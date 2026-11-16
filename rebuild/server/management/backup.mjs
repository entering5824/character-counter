import { BSON, ObjectId } from "mongodb";

// This is a complete database-record export, not a Storage or index backup.
// Canonical Extended JSON preserves MongoDB types for a future restore tool.
export function createBackupService({ db, client, now = () => new Date() }) {
  function parseBackup(backup) {
    const fail = (message) => { throw Object.assign(new Error(message), { status: 400 }); };
    if (!backup || backup.schemaVersion !== 3 || backup.format !== "mongodb-canonical-ejson" || !backup.collections || typeof backup.collections !== "object") fail("unsupported backup format");
    let collections;
    try { collections = BSON.EJSON.deserialize(backup.collections, { relaxed: false }); }
    catch { fail("backup contains invalid MongoDB Extended JSON"); }
    const names = ["users", "characters", "scores"];
    if (names.some((name) => !Array.isArray(collections[name])) || Object.keys(collections).some((name) => !names.includes(name))) fail("backup must contain users, characters and scores only");
    for (const name of names) {
      if (collections[name].some((record) => !record || typeof record !== "object" || Array.isArray(record))) fail(`invalid ${name} records`);
      if (backup.counts?.[name] !== collections[name].length) fail(`backup ${name} count does not match`);
    }
    const unique = (items, key) => new Set(items.map(key)).size === items.length;
    if (!unique(collections.users, (item) => String(item._id)) || !unique(collections.users, (item) => item.username) || collections.users.some((item) => !(item._id instanceof ObjectId) || typeof item.username !== "string" || !item.username)) fail("backup contains invalid or duplicate users");
    if (!unique(collections.characters, (item) => String(item._id)) || !unique(collections.characters, (item) => `${item.game}:${item.slug}`) || collections.characters.some((item) => !(item._id instanceof ObjectId) || !["gi", "hsr", "zzz", "ww"].includes(item.game) || typeof item.slug !== "string" || !item.slug)) fail("backup contains invalid or duplicate characters");
    const userIds = new Set(collections.users.map((item) => String(item._id)));
    if (!unique(collections.scores, (item) => String(item._id)) || !unique(collections.scores, (item) => `${String(item.userId)}:${item.game}:${item.counterId || "default"}`) || collections.scores.some((item) => !(item._id instanceof ObjectId) || !(item.userId instanceof ObjectId) || !userIds.has(String(item.userId)) || !["gi", "hsr", "zzz", "ww"].includes(item.game) || (item.counterId !== undefined && typeof item.counterId !== "string"))) fail("backup contains invalid or duplicate scores");
    return collections;
  }
  return {
    async exportRecords() {
      const names = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((item) => item.name));
      if (["users", "characters", "scores"].some((name) => !names.has(name))) throw new Error("required collection is missing");
      const session = client.startSession();
      try {
        const records = await session.withTransaction(async () => {
          const result = {};
          for (const name of ["users", "characters", "scores"]) result[name] = await db.collection(name).find({}, { session }).toArray();
          return result;
        }, { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } });
        return {
          schemaVersion: 3,
          format: "mongodb-canonical-ejson",
          database: db.databaseName,
          exportedAt: now().toISOString(),
          consistentSnapshot: true,
          includesCredentials: true,
          includesStorageFiles: false,
          includesIndexes: false,
          counts: Object.fromEntries(Object.entries(records).map(([name, docs]) => [name, docs.length])),
          collections: BSON.EJSON.serialize(records, { relaxed: false }),
        };
      } finally { await session.endSession(); }
    },
    async previewRestore(backup) {
      const collections = parseBackup(backup);
      const names = ["users", "characters", "scores"];
      const current = Object.fromEntries(await Promise.all(names.map(async (name) => [name, await db.collection(name).countDocuments()])));
      return { database: db.databaseName, sourceDatabase: typeof backup.database === "string" ? backup.database : null, exportedAt: backup.exportedAt || null, incoming: Object.fromEntries(names.map((name) => [name, collections[name].length])), current, replacesAllRecords: true, includesStorageFiles: false, includesIndexes: false };
    },
    async restoreRecords(backup, confirmation) {
      if (confirmation !== db.databaseName) throw Object.assign(new Error("database confirmation does not match"), { status: 400 });
      const collections = parseBackup(backup);
      const names = ["users", "characters", "scores"];
      const session = client.startSession();
      try {
        await session.withTransaction(async () => {
          for (const name of names) {
            const collection = db.collection(name);
            await collection.deleteMany({}, { session });
            if (collections[name].length) await collection.insertMany(collections[name], { ordered: true, session });
          }
        }, { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } });
      } finally { await session.endSession(); }
      return { restored: true, database: db.databaseName, counts: Object.fromEntries(names.map((name) => [name, collections[name].length])) };
    },
  };
}
