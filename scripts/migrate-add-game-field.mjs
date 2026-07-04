import "dotenv/config";
import dns from "node:dns";
import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;
if (!uri) throw new Error("Missing MONGODB_URI environment variable.");

const dbName = process.env.MONGODB_DB || "gacha_counter_madeByEntering";
const collectionNames = {
  main: process.env.MAIN_COLLECTION || "game_states",
  count: process.env.COUNT_COLLECTION || "counter_summaries",
  link: process.env.LINK_COLLECTION || "character_equipment_links",
};
const dnsServers = (process.env.MONGODB_DNS_SERVERS || "1.1.1.1,8.8.8.8")
  .split(",")
  .map((value) => value.trim())
  .filter(Boolean);

if (dnsServers.length > 0) {
  try {
    dns.setServers(dnsServers);
  } catch {
    // Fall back to the system resolver when the configured servers are invalid.
  }
}

const client = new MongoClient(uri);

async function addDefaultGame(collection, label) {
  const result = await collection.updateMany(
    { game: { $exists: false } },
    { $set: { game: "zzz" } },
  );
  console.log(`[migrate-add-game] ${label}: matched=${result.matchedCount} updated=${result.modifiedCount}`);
}

try {
  await client.connect();
  const db = client.db(dbName);
  const mainCol = db.collection(collectionNames.main);
  const countCol = db.collection(collectionNames.count);
  const linkCol = db.collection(collectionNames.link);

  await addDefaultGame(mainCol, collectionNames.main);
  await addDefaultGame(countCol, collectionNames.count);
  await addDefaultGame(linkCol, collectionNames.link);

  const equipmentResult = await linkCol.updateMany(
    { equipment: { $exists: false }, wEngine: { $type: "string" } },
    [{ $set: { equipment: "$wEngine" } }],
  );
  console.log(
    `[migrate-add-game] ${collectionNames.link}.equipment: matched=${equipmentResult.matchedCount} updated=${equipmentResult.modifiedCount}`,
  );
  console.log("[migrate-add-game] complete; legacy wEngine fields were retained for rollback safety.");
} finally {
  await client.close();
}
