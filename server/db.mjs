import dns from "node:dns";
import { MongoClient } from "mongodb";

const MONGODB_URI = process.env.MONGODB_URI;
const DB_NAME = process.env.MONGODB_DB || "gacha_counter_madeByEntering";
export const EVENTS_COLLECTION = process.env.EVENTS_COLLECTION || "analytics_events";
const DEFAULT_DNS_SERVERS = Object.freeze(["1.1.1.1", "8.8.8.8"]);

try {
  dns.setServers([...DEFAULT_DNS_SERVERS]);
} catch {
  // Continue with the system resolver when the runtime rejects the fallback list.
}

let clientPromise = null;
let dbPromise = null;

async function getClient() {
  if (!MONGODB_URI) {
    throw new Error("Missing MONGODB_URI environment variable.");
  }

  if (!clientPromise) {
    const client = new MongoClient(MONGODB_URI);
    clientPromise = client.connect().then(() => client);
  }

  return clientPromise;
}

export async function getDB() {
  if (!dbPromise) {
    dbPromise = getClient().then((client) => client.db(DB_NAME));
  }
  return dbPromise;
}

export async function closeDB() {
  if (!clientPromise) return;
  const client = await clientPromise;
  clientPromise = null;
  dbPromise = null;
  await client.close();
}
