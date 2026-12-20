import "dotenv/config";
import { ALLOWED_COLLECTIONS, backupCollections, closeDB, getDB } from "./config.mjs";
try {
  const db = await getDB();
  await db.command({ ping: 1 });
  const names = (await db.listCollections({}, { nameOnly: true }).toArray()).map((x) => x.name).sort();
  console.log(`database=${db.databaseName}`);
  console.log(`collections=${names.join(",")}`);
  const indexes = {};
  for (const name of backupCollections(names)) indexes[name] = await db.collection(name).listIndexes().toArray();
  console.log(`indexes=${JSON.stringify(Object.fromEntries(Object.entries(indexes).map(([name, values]) => [name, values.map((value) => value.name)])))}`);
  const unexpected = names.filter((x) => !ALLOWED_COLLECTIONS.includes(x) && x !== "security_state" && !x.startsWith("system."));
  if (unexpected.length) { console.warn(`unexpected=${unexpected.join(",")}`); process.exitCode = 2; }
} finally { await closeDB(); }
