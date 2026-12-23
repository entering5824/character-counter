import "dotenv/config";
import { MongoClient } from "mongodb";
import { ensureRuntimeIndexes, ensureIndex } from "../../backend/src/db/indexes.mjs";
import { getConfig } from "./config.mjs";

const { mongodbUri, databaseName } = getConfig();
if (!mongodbUri || process.argv[2] !== databaseName) throw Error("Pass the configured database name explicitly");
const client = new MongoClient(mongodbUri, { serverSelectionTimeoutMS: 8000 });
try {
  const db = client.db(databaseName);
  const names = (await db.listCollections().toArray()).map(item => item.name);
  if (!["users", "scores", "characters"].every(name => names.includes(name))) throw Error("Missing base collections");
  process.env.RUNTIME_INDEX_MODE = "ensure";
  await ensureRuntimeIndexes(db);
  await ensureIndex(db.collection("security_state"), { expiresAt: 1 }, { expireAfterSeconds: 0 });
  console.log("Runtime indexes ready");
} finally { await client.close(); }
