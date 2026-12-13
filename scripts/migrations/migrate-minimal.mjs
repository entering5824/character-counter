import { MongoClient, BSON } from "mongodb";
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { createStorageInventory } from "../../backend/src/modules/assets/assets.mjs";
import { targetConfig, games, objectPath } from "../../backend/src/modules/assets/target.mjs";

const [task, file, mode = "dry-run"] = process.argv.slice(2);
const { MIGRATION_URI, MIGRATION_DB, CONFIRM_DATABASE, VERIFIED_BACKUP_SHA256 } = process.env;
if (!MIGRATION_URI || !MIGRATION_DB || !["paths","cleanup"].includes(task) || !file || !["dry-run","apply","rollback"].includes(mode)) throw Error("Set MIGRATION_URI and MIGRATION_DB. Use paths|cleanup plan.json [dry-run|apply|rollback]");
const client = new MongoClient(MIGRATION_URI);
const db = client.db(MIGRATION_DB);
const extras = ["counter_receipts","rate_limits","rosters","weapons","assets","app_meta"];
const hash = data => createHash("sha256").update(data).digest("hex");
async function snapshot(name) {
  const collection = db.collection(name);
  return { name, indexes: await collection.indexes(), documents: await collection.find().sort({ _id: 1 }).toArray() };
}
async function mapping() {
  const inventory = createStorageInventory(targetConfig());
  const objects = (await Promise.all(games.map(g => inventory.scan(g)))).flatMap(r => r.assets);
  const changes = [], missing = [];
  for await (const c of db.collection("characters").find().sort({ _id: 1 })) {
    for (const [kind, item, field] of [["character", c, "imagePath"], ["weapon", c.signatureWeapon, "signatureWeapon.imagePath"]]) {
      if (!item) continue;
      const stem = objectPath(c.game, kind, item.slug, "webp").slice(0,-4);
      const matches = objects.filter(o => o.storagePath.replace(/[^.]+$/, "") === stem);
      if (matches.length !== 1 || !matches[0].ready) { missing.push(stem); continue; }
      const asset = matches[0];
      const bytes = await inventory.download(asset.storagePath);
      if (!asset.size || bytes.length !== asset.size) throw Error("Invalid object size");
      changes.push({ id: c._id, field, before: item.imagePath ?? null, absent: !Object.hasOwn(item,"imagePath"), after: asset.storagePath, sha256: hash(bytes) });
    }
  }
  if (!changes.length && !missing.length) throw Error("Empty catalog");
  return { changes, missing };
}
const encode = data => JSON.stringify(BSON.EJSON.serialize(data, { relaxed: false }));
try {
  const names = (await db.listCollections({}, { nameOnly: true }).toArray()).map(c => c.name);
  if (["users","scores","characters"].some(n => !names.includes(n))) throw Error("Missing application collection");
  const prepare = async () => task === "paths" ? mapping() : Promise.all(extras.filter(n => names.includes(n)).map(snapshot));
  if (mode === "dry-run") {
    const data = await prepare();
    const json = encode({ database: MIGRATION_DB, task, data });
    await writeFile(file, json, { flag: "wx", mode: 0o600 });
    console.log({ plan: hash(json), missing: Array.isArray(data) ? undefined : data.missing.length, changes: Array.isArray(data) ? data.length : data.changes.length });
  } else {
    const json = await readFile(file,"utf8");
    const plan = BSON.EJSON.deserialize(JSON.parse(json), { relaxed: false });
    if (CONFIRM_DATABASE !== MIGRATION_DB || plan.database !== MIGRATION_DB || plan.task !== task || process.env.APPROVED_PLAN_SHA256 !== hash(json) || !/^[a-f0-9]{64}$/.test(VERIFIED_BACKUP_SHA256 || "")) throw Error("Require reviewed plan, confirmed target and verified recovery backup digest");
    if (mode === "apply" && encode(await prepare()) !== encode(plan.data)) throw Error("Data changed, repeat dry-run");
    if (task === "paths") {
      if (plan.data.missing.length) throw Error("Missing or ambiguous assets");
      await client.withSession(session => session.withTransaction(async () => {
        for (const row of plan.data.changes) {
          if (!["imagePath","signatureWeapon.imagePath"].includes(row.field)) throw Error("Invalid field");
          const rollback = mode === "rollback";
          const update = rollback && row.absent ? { $unset: { [row.field]: "" } } : { $set: { [row.field]: rollback ? row.before : row.after } };
          const result = await db.collection("characters").updateOne({ _id: row.id, [row.field]: rollback ? row.after : row.before }, { ...update, $inc: { revision: 1 } }, { session });
          if (!result.matchedCount) throw Error("Path conflict");
        }
      }));
    } else {
      for (const row of plan.data) {
        if (!extras.includes(row.name)) throw Error("Forbidden collection");
        if (mode === "apply") {
          if (encode(await snapshot(row.name)) !== encode(row)) throw Error("Collection changed");
          await db.collection(row.name).drop();
        } else {
          if (names.includes(row.name)) {
            if (encode(await snapshot(row.name)) !== encode(row)) throw Error("Rollback conflict");
            continue;
          }
          const collection = await db.createCollection(row.name);
          if (row.documents.length) await collection.insertMany(row.documents);
          for (const index of row.indexes.filter(i => i.name !== "_id_")) {
            const { key, v: _version, ...options } = index;
            await collection.createIndex(key, options);
          }
        }
      }
    }
  }
} finally { await client.close(); }
