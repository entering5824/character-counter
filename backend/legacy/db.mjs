import { MongoClient } from "mongodb";
import { ALLOWED_COLLECTIONS, assertConfig, getConfig } from "./config.mjs";

let clientPromise = null;
let dbPromise = null;

export function restrictCollections(db) {
  return new Proxy(db, {
    get(target, property) {
      if (property === "collection") return (name, ...args) => {
        if (!ALLOWED_COLLECTIONS.includes(name)) throw new Error(`Collection is not allowed: ${name}`);
        return target.collection(name, ...args);
      };
      const value = Reflect.get(target, property, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

export async function getClient() {
  const config = getConfig();
  assertConfig(config);

  if (!clientPromise) {
    const client = new MongoClient(config.mongodbUri, {
      maxPoolSize: 10,
      minPoolSize: 0,
      maxIdleTimeMS: 60000,
      serverSelectionTimeoutMS: 8000,
      connectTimeoutMS: 8000,
      socketTimeoutMS: 30000,
    });

    clientPromise = client.connect()
      .then(() => client)
      .catch((error) => {
        clientPromise = null;
        throw error;
      });
  }

  return clientPromise;
}

export async function getDB() {
  if (!dbPromise) {
    dbPromise = getClient()
      .then((client) => restrictCollections(client.db(getConfig().databaseName)))
      .catch((error) => {
        dbPromise = null;
        throw error;
      });
  }

  return dbPromise;
}

export async function closeDB() {
  if (!clientPromise) return;

  const client = await clientPromise.catch(() => null);
  clientPromise = null;
  dbPromise = null;

  if (client) await client.close();
}

const INDEXES = Object.freeze({
  users: [
    { key: { username: 1 }, unique: true },
    { key: { active: 1, createdAt: 1 } },
  ],
  characters: [
    { key: { game: 1, slug: 1 }, unique: true },
    { key: { game: 1, active: 1, pool: 1, order: 1, name: 1 } },
  ],
  scores: [
    { key: { userId: 1, game: 1, counterId: 1 }, unique: true },
    { key: { game: 1, updatedAt: -1, userId: 1 } },
  ],
});

async function assertNoDuplicates(collection, fields, label) {
  const duplicate = await collection.aggregate([
    { $group: { _id: fields, count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
    { $limit: 1 },
  ]).next();
  if (duplicate) {
    const error = new Error(`cannot create ${label}: duplicate data exists`);
    error.code = "DUPLICATE_INDEX_DATA";
    error.details = { index: label, key: duplicate._id, count: duplicate.count };
    throw error;
  }
}

function hasEquivalentIndex(existingIndexes, requestedIndex) {
  const requestedKey = JSON.stringify(requestedIndex.key);
  return existingIndexes.some((existingIndex) => (
    JSON.stringify(existingIndex.key) === requestedKey
    && Boolean(existingIndex.unique) === Boolean(requestedIndex.unique)
  ));
}

async function createMissingIndexes(collection, indexes) {
  let existingIndexes = [];
  try {
    existingIndexes = (await collection.listIndexes().toArray()) || [];
  } catch (error) {
    if (error?.code !== 26 && error?.codeName !== "NamespaceNotFound") throw error;
  }

  const missingIndexes = indexes.filter((index) => !hasEquivalentIndex(existingIndexes, index));
  if (missingIndexes.length) await collection.createIndexes(missingIndexes);
}

export async function ensureIndexes(db) {
  await assertNoDuplicates(db.collection("users"), "$username", "users_username_unique");
  await assertNoDuplicates(db.collection("characters"), { game: "$game", slug: "$slug" }, "characters_game_slug_unique");
  await assertNoDuplicates(db.collection("scores"), { userId: "$userId", game: "$game", counterId: "$counterId" }, "scores_owner_game_counter_unique");

  for (const [collectionName, indexes] of Object.entries(INDEXES)) {
    await createMissingIndexes(db.collection(collectionName), indexes);
  }
  return INDEXES;
}
