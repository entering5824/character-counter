import "dotenv/config";
import { MongoClient } from "mongodb";
import { ensureEventIndexes } from "../../backend/src/db/indexes.mjs";
import { legacyRows, migrateScore, projectHistory } from "../../backend/src/modules/counters/events.mjs";
import assert from "node:assert/strict";

const [mode = "--dry-run", confirmation] = process.argv.slice(2);
const { MONGODB_DB: database, MONGODB_URI: uri } = process.env;
if (!database || !uri || !["--dry-run", "--apply"].includes(mode) ||
    (mode === "--apply" && confirmation !== database) ||
    (process.env.APP_ENV === "staging" && database !== "GachaCounter_staging")) {
  throw Error("Set MONGODB_DB and MONGODB_URI. Use --dry-run or --apply <exact database name>");
}
const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
const db = client.db(database);
const counts = { candidates: 0, events: 0, receipts: 0, migrated: 0 };
try {
  if (!await db.listCollections({ name: "scores" }).hasNext()) throw Error("Missing scores collection");
  const scores = db.collection("scores");
  const query = { "history.source": { $ne: "pull_events" } };
  const duplicate = await scores.aggregate([
    { $group: { _id: { userId: "$userId", game: "$game", counterId: { $ifNull: ["$counterId", "default"] } }, n: { $sum: 1 } } },
    { $match: { n: { $gt: 1 } } }, { $limit: 1 },
  ]).hasNext();
  if (duplicate) throw Error("Duplicate counter scope. Resolve before migration.");
  for await (const row of scores.find(query)) {
    const { events, receipts } = legacyRows(row);
    const projected = await projectHistory(events.reverse());
    for (const pool of ["standard", "limited"]) {
      if (!assertHistory(projected[pool], row.history?.[pool] ?? [])) throw Error("History replay mismatch");
    }
    counts.candidates++;
    counts.events += events.length;
    counts.receipts += receipts.length;
  }
  if (mode === "--apply") {
    await ensureEventIndexes(db);
    for await (const row of scores.find(query, { projection: { _id: 1 } })) {
      if (await migrateScore(db, client, row._id)) counts.migrated++;
    }
    assert.equal(await scores.countDocuments(query), 0);
  }
  console.log(JSON.stringify({ database, mode, ...counts }));
} finally { await client.close(); }

function assertHistory(actual, expected) {
  return actual.length === expected.length && actual.every((item, index) => item === expected[index]);
}
