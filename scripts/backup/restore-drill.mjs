import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { BSON, MongoClient } from "mongodb";
import { backupCollections } from "../ops/config.mjs";
import { sha256 } from "./lib/storage-backup.mjs";

const [directory, port] = process.argv.slice(2);
if (!directory || !/^\d{1,5}$/.test(port)) throw Error("Expected backup directory and isolated local mongod port");
const manifest = JSON.parse(await readFile(join(directory, "manifest.json"), "utf8"));
assert.equal(manifest.consistentSnapshot, true);
assert.equal(manifest.summary.unavailable, 0);
const names = manifest.collections.map(entry => entry.name);
assert.deepEqual(names.sort(), [...backupCollections(names)].sort());
for (const object of manifest.objects) {
  assert.equal(object.file, "objects/" + sha256(object.storagePath) + ".bin");
  assert.equal(sha256(await readFile(join(directory, object.file))), object.sha256);
}

// Never take a connection string, database name or replica set peers from the backup.
const client = new MongoClient("mongodb://127.0.0.1:" + port, {
  directConnection: true, serverSelectionTimeoutMS: 10000, promoteValues: false,
});
const db = client.db("restore_test_" + randomUUID().replaceAll("-", ""));
const fingerprints = docs => docs.map(doc => sha256(BSON.EJSON.stringify(doc, { relaxed: false }))).sort();
let created = false;
try {
  assert.equal((await db.listCollections().toArray()).length, 0);
  for (const { name, file, count, sha256: checksum, options, indexes } of manifest.collections) {
    assert.equal(file, name + ".ejson");
    const bytes = await readFile(join(directory, file));
    assert.equal(sha256(bytes), checksum);
    const docs = BSON.EJSON.parse(bytes.toString(), { relaxed: false });
    assert.equal(docs.length, count);
    if (name === "scores" && !names.includes("pull_events")) {
      assert.ok(!docs.some(score => score.history?.source === "pull_events"));
    }
    const collection = await db.createCollection(name, options);
    created = true;
    if (count) await collection.insertMany(docs);
    for (const index of indexes) {
      if (index.name === "_id_") continue;
      const spec = { ...index };
      delete spec.v;
      delete spec.ns;
      await collection.createIndexes([spec]);
    }
    assert.deepEqual((await collection.indexes()).map(i => i.name).sort(), indexes.map(i => i.name).sort());
    assert.deepEqual(fingerprints(await collection.find().toArray()), fingerprints(docs));
    console.log(name, count, "records verified");
  }
} finally {
  try { if (created) await db.dropDatabase(); }
  finally { await client.close(); }
}
