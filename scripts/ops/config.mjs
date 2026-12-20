import { MongoClient } from "mongodb";
import { targetConfig } from "../../backend/src/modules/assets/target.mjs";

export const ALLOWED_COLLECTIONS = ["users", "characters", "scores"];

export function getConfig() {
  const target = targetConfig();
  if (process.env.APP_ENV === "staging" && !process.env.MONGODB_URI) throw new Error("Missing staging URI");
  return {
    mongodbUri: process.env.MONGODB_URI,
    databaseName: process.env.MONGODB_DB || "GachaCounter",
    supabaseUrl: target.url,
    supabaseBucket: target.bucket,
    supabaseServiceRoleKey: target.key,
  };
}

let client;
export function getDB() {
  const { mongodbUri, databaseName } = getConfig();
  if (!mongodbUri) throw new Error("Missing MONGODB_URI");
  client ??= new MongoClient(mongodbUri, { serverSelectionTimeoutMS: 10000 });
  return client.db(databaseName);
}

export function closeDB() {
  return client?.close();
}
