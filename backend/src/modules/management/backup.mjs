import { serializeUser } from "../auth/sessions.mjs";
import { warnings } from "./integrity.mjs";
import { BSON, ObjectId } from "mongodb";
import { createHash, randomUUID } from "node:crypto";

const checksum = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
// This is a complete database-record export, not a Storage or index backup.
// Canonical Extended JSON preserves MongoDB types for a future restore tool.
export function createBackupService({ db, client = undefined, now = () => new Date() }) {
  const storageNames = ["users", "characters", "scores"];
  function parseBackup(backup) {
    const fail = (message) => { throw Object.assign(new Error(message), { status: 400 }); };
    if (!backup || ![3, 4].includes(backup.schemaVersion) || backup.format !== "mongodb-canonical-ejson" || !backup.collections || typeof backup.collections !== "object") fail("unsupported backup format");
    if (backup.sha256 !== undefined && backup.sha256 !== checksum(backup.collections)) fail("backup checksum mismatch");
    let collections;
    try { collections = BSON.EJSON.deserialize(backup.collections, { relaxed: false }); }
    catch { fail("backup contains invalid MongoDB Extended JSON"); }
    const names = storageNames;
    if (names.some((name) => !Array.isArray(collections[name]))) fail("backup contains invalid collections");
    for (const name of names) {
      if (collections[name].some((record) => !record || typeof record !== "object" || Array.isArray(record))) fail(`invalid ${name} records`);
      if (backup.counts?.[name] !== collections[name].length) fail(`backup ${name} count does not match`);
    }
    const unique = (items, key) => new Set(items.map(key)).size === items.length;
    if (!unique(collections.users, (item) => String(item._id)) || !unique(collections.users, (item) => item.username) || collections.users.some((item) => !(item._id instanceof ObjectId) || typeof item.username !== "string" || !item.username)) fail("backup contains invalid or duplicate users");
    if (!collections.users.some((user) => serializeUser(user).privateControl)) fail("backup must contain the active control account");
    if (!unique(collections.characters, (item) => String(item._id)) || !unique(collections.characters, (item) => `${item.game}:${item.slug}`) || collections.characters.some((item) => !(item._id instanceof ObjectId) || !["gi", "hsr", "zzz", "ww"].includes(item.game) || typeof item.slug !== "string" || !item.slug)) fail("backup contains invalid or duplicate characters");
    if (!unique(collections.scores, (item) => String(item._id)) || !unique(collections.scores, (item) => `${String(item.userId)}:${item.game}:${item.counterId || "default"}`) || collections.scores.some((item) => !(item._id instanceof ObjectId) || !(item.userId instanceof ObjectId) || !["gi", "hsr", "zzz", "ww"].includes(item.game) || (item.counterId !== undefined && typeof item.counterId !== "string"))) fail("backup contains invalid or duplicate scores");
    return Object.fromEntries(names.map(name => [name, collections[name]]));
  }
  return {
    async exportRecords() {
      const names = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((item) => item.name));
      if (storageNames.some((name) => !names.has(name))) throw new Error("required collection is missing");
      const session = client.startSession();
      try {
        const records = await session.withTransaction(async () => {
          const result = {};
          for (const name of storageNames) result[name] = await db.collection(name).find({}, { session }).toArray();
          return result;
        }, { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } });
        const backup = {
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
        backup.sha256 = checksum(backup.collections);
        // The management UI uploads backups through a bounded JSON request.
        // Never produce an in-app export that cannot be restored by that UI.
        if (Buffer.byteLength(JSON.stringify(backup), "utf8") > 44 * 1024 * 1024) {
          throw Object.assign(new Error("backup exceeds the in-app restore limit; use a MongoDB backup tool"), { status: 413 });
        }
        return backup;
      } finally { await session.endSession(); }
    },
    async previewRestore(backup) {
      const collections = parseBackup(backup);
      const names = storageNames;
      const current = Object.fromEntries(await Promise.all(names.map(async (name) => [name, await db.collection(name).countDocuments()])));
      return { warnings: warnings(collections), checksumVerified: Boolean(backup.sha256), ignored: Object.keys(backup.collections).filter(k => !names.includes(k)), database: db.databaseName, sourceDatabase: typeof backup.database === "string" ? backup.database : null, exportedAt: backup.exportedAt || null, incoming: Object.fromEntries(names.map((name) => [name, collections[name].length])), current, replacesAllRecords: true, includesStorageFiles: false, includesIndexes: false };
    },
    async restoreRecords(backup, confirmation) {
      if (confirmation !== db.databaseName) throw Object.assign(new Error("database confirmation does not match"), { status: 400 });
      const collections = parseBackup(backup);
      const names = storageNames;
      collections.users = collections.users.map((user) => ({ ...user, sessionEpoch: randomUUID() }));
      const session = client.startSession();
      try {
        await session.withTransaction(async () => {
          for (const name of names) {
            const collection = db.collection(name);
            await collection.deleteMany({}, { session });
            if (collections[name].length) await collection.insertMany(collections[name], { ordered: true, session });
            if (await collection.countDocuments({}, { session }) !== collections[name].length) throw new Error("Restore verification failed");
          }
        }, { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } });
      } finally { await session.endSession(); }
      return { restored: true, database: db.databaseName, counts: Object.fromEntries(names.map((name) => [name, collections[name].length])) };
    },
  };
}
