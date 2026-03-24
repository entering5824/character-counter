import { MongoClient } from "mongodb";

const MONGODB_URI = process.env.MONGODB_URI;
const DB_NAME = process.env.MONGODB_DB || "character_counter";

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
