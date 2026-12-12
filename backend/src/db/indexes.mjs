function sameKey(left, right) {
  return JSON.stringify(Object.entries(left || {})) === JSON.stringify(Object.entries(right || {}));
}

function compatible(existing, options) {
  return Boolean(existing.unique) === Boolean(options.unique)
    && Boolean(existing.sparse) === Boolean(options.sparse)
    && JSON.stringify(existing.partialFilterExpression || null) === JSON.stringify(options.partialFilterExpression || null)
    && JSON.stringify(existing.collation || null) === JSON.stringify(options.collation || null)
    && (existing.expireAfterSeconds ?? null) === (options.expireAfterSeconds ?? null);
}

export async function ensureIndex(collection, key, options = {}) {
  let indexes = [];
  try {
    indexes = await collection.listIndexes().toArray();
  } catch (error) {
    if (error?.code !== 26 && error?.codeName !== "NamespaceNotFound") throw error;
  }

  const existing = indexes.find((index) => sameKey(index.key, key));
  if (existing) {
    if (!compatible(existing, options)) {
      throw new Error(`Existing index ${existing.name} on ${JSON.stringify(key)} has incompatible options.`);
    }
    return existing.name;
  }

  return collection.createIndex(key, options);
}

export async function ensureRuntimeIndexes(db) {
  await ensureIndex(db.collection("scores"), { userId: 1, game: 1, counterId: 1 }, { unique: true });
  await ensureIndex(db.collection("characters"), { game: 1, slug: 1 }, { unique: true });
  await ensureIndex(db.collection("users"), { username: 1 }, { unique: true });
}
