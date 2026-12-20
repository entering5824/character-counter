import { MongoClient, BSON } from "mongodb";
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const [task, file, mode = "dry-run"] = process.argv.slice(2);
const { MIGRATION_URI, MIGRATION_DB, CONFIRM_DATABASE, VERIFIED_BACKUP_SHA256 } = process.env;
if (!MIGRATION_URI || !MIGRATION_DB || task !== "cleanup" || !file || !["dry-run","apply","rollback"].includes(mode)) throw Error("Set MIGRATION_URI and MIGRATION_DB. Use cleanup plan.json [dry-run|apply|rollback]");
const client = new MongoClient(MIGRATION_URI);
const db = client.db(MIGRATION_DB);
const extras = ["counter_receipts","rate_limits","rosters","weapons","assets","app_meta"];
const hash = data => createHash("sha256").update(data).digest("hex");
async function snapshot(name) {
  const collection = db.collection(name);
  return { name, indexes: await collection.indexes(), documents: await collection.find().sort({ _id: 1 }).toArray() };
}
const encode = data => JSON.stringify(BSON.EJSON.serialize(data, { relaxed: false }));
try {
  const names = (await db.listCollections({}, { nameOnly: true }).toArray()).map(c => c.name);
  if (["users","scores","characters"].some(n => !names.includes(n))) throw Error("Missing application collection");
  const prepare = async () => Promise.all(extras.filter(n => names.includes(n)).map(snapshot));
  if (mode === "dry-run") {
    const data = await prepare();
    const json = encode({ database: MIGRATION_DB, task, data });
    await writeFile(file, json, { flag: "wx", mode: 0o600 });
    console.log({ plan: hash(json), changes: data.length });
  } else {
    const json = await readFile(file,"utf8");
    const plan = BSON.EJSON.deserialize(JSON.parse(json), { relaxed: false });
    if (CONFIRM_DATABASE !== MIGRATION_DB || plan.database !== MIGRATION_DB || plan.task !== task || process.env.APPROVED_PLAN_SHA256 !== hash(json) || !/^[a-f0-9]{64}$/.test(VERIFIED_BACKUP_SHA256 || "")) throw Error("Require reviewed plan, confirmed target and verified recovery backup digest");
    if (mode === "apply" && encode(await prepare()) !== encode(plan.data)) throw Error("Data changed, repeat dry-run");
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
} finally { await client.close(); }
