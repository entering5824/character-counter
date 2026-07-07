import dns from "node:dns";
import { MongoClient } from "mongodb";

const MONGODB_URI = process.env.MONGODB_URI;
const DB_NAME = process.env.MONGODB_DB || "gacha_counter_madeByEntering";
export const EVENTS_COLLECTION = process.env.EVENTS_COLLECTION || "analytics_events";

function parsePositiveInteger(value, fallback, min = 1, max = 10_000) {
  const numeric = Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.max(min, Math.min(max, numeric));
}

// Some local DNS resolvers refuse SRV queries (causing "querySrv ECONNREFUSED"
// when connecting to mongodb+srv://...). Force the Node DNS resolver to use
// public DNS servers so MongoDB SRV lookups don't depend on system DNS.
const DNS_SERVERS = (process.env.MONGODB_DNS_SERVERS || "1.1.1.1,8.8.8.8")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

if (DNS_SERVERS.length > 0) {
  try {
    dns.setServers(DNS_SERVERS);
  } catch {
    // Fall back to system DNS if the provided servers are invalid.
  }
}

let clientPromise = null;
let dbPromise = null;

async function getClient() {
  if (!MONGODB_URI) {
    throw new Error("Missing MONGODB_URI environment variable.");
  }

  if (!clientPromise) {
    const client = new MongoClient(MONGODB_URI, {
      maxPoolSize: parsePositiveInteger(process.env.MONGODB_MAX_POOL_SIZE, 20, 1, 200),
      serverSelectionTimeoutMS: parsePositiveInteger(process.env.MONGODB_SERVER_SELECTION_TIMEOUT_MS, 10_000, 1_000, 60_000),
    });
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
