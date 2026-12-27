import { GAME_IDS } from "../../../../shared/games/ids.js";
import { serializeUser } from "../auth/sessions.mjs";
import { warnings } from "./integrity.mjs";
import { BSON, ObjectId } from "mongodb";
import { createHash, randomUUID } from "node:crypto";

const checksum = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
// This is a complete database-record export, not a Storage or index backup.
// Canonical Extended JSON preserves MongoDB types for a future restore tool.
export function createBackupService({ db, client = undefined, now = () => new Date() }) {
  const storageNames = ["users", "characters", "scores", "pull_events", "mutation_receipts"];
  function parseBackup(backup) {
    const fail = (message) => { throw Object.assign(new Error(message), { status: 400 }); };
    if (!backup || ![3, 4, 5].includes(backup.schemaVersion) || backup.format !== "mongodb-canonical-ejson" || !backup.collections || typeof backup.collections !== "object") fail("unsupported backup format");
    if (backup.sha256 !== undefined && backup.sha256 !== checksum(backup.collections)) fail("backup checksum mismatch");
    let collections;
    try { collections = BSON.EJSON.deserialize(backup.collections, { relaxed: false }); }
    catch { fail("backup contains invalid MongoDB Extended JSON"); }
    const names = storageNames;
    if (backup.schemaVersion < 5) {
      if (collections.scores?.some?.(s => s?.history?.source === "pull_events")) fail("event collections required");
      collections.pull_events = [];
      collections.mutation_receipts = [];
    }
    if (names.some((name) => !Array.isArray(collections[name]))) fail("backup contains invalid collections");
    for (const name of names) {
      if (collections[name].some((record) => !record || typeof record !== "object" || Array.isArray(record))) fail(`invalid ${name} records`);
      if ((backup.schemaVersion === 5 || !["pull_events", "mutation_receipts"].includes(name)) && backup.counts?.[name] !== collections[name].length) fail(`backup ${name} count does not match`);
    }
    const unique = (items, key) => new Set(items.map(key)).size === items.length;
    if (!unique(collections.users, (item) => String(item._id)) || !unique(collections.users, (item) => item.username) || collections.users.some((item) => !(item._id instanceof ObjectId) || typeof item.username !== "string" || !item.username)) fail("backup contains invalid or duplicate users");
    if (!collections.users.some((user) => serializeUser(user).privateControl)) fail("backup must contain the active control account");
    if (!unique(collections.characters, (item) => String(item._id)) || !unique(collections.characters, (item) => `${item.game}:${item.slug}`) || collections.characters.some((item) => !(item._id instanceof ObjectId) || !GAME_IDS.includes(item.game) || typeof item.slug !== "string" || !item.slug)) fail("backup contains invalid or duplicate characters");
    if (!unique(collections.scores, (item) => String(item._id)) || !unique(collections.scores, (item) => `${String(item.userId)}:${item.game}:${item.counterId || "default"}`) || collections.scores.some((item) => !(item._id instanceof ObjectId) || !(item.userId instanceof ObjectId) || !GAME_IDS.includes(item.game) || (item.counterId !== undefined && typeof item.counterId !== "string"))) fail("backup contains invalid or duplicate scores");
    const scope = row => JSON.stringify([String(row.userId), row.game, row.counterId]);
    const migrated = new Map(collections.scores.filter(row => row.history?.source === "pull_events")
      .map(row => [scope(row), Number(row.revision ?? 0)]));
    for (const name of ["pull_events", "mutation_receipts"]) {
      for (const row of collections[name]) {
        const revision = Number(row.revision);
        if (!(row.userId instanceof ObjectId) || !migrated.has(scope(row)) ||
            !Number.isSafeInteger(revision) || revision < 0 || revision > migrated.get(scope(row))) fail("invalid event scope");
        if (name === "mutation_receipts") {
          if (!(row.expiresAt instanceof Date) || typeof row.clientMutationId !== "string") fail("invalid receipt");
          continue;
        }
        if (!Number.isSafeInteger(Number(row.sequence)) || Number(row.sequence) < 0) fail("invalid event sequence");
        if (row.kind === "reset") continue;
        if (row.kind === "selection") {
          if (!Array.isArray(row.entities) || row.entities.some(item => typeof item !== "string")) fail("invalid selection");
          continue;
        }
        if (!["import", "snapshot", "pull"].includes(row.kind) || !["standard", "limited"].includes(row.pool) ||
            typeof row.entity !== "string" || !Number.isSafeInteger(Number(row.delta)) || Math.abs(Number(row.delta)) > 99999) fail("invalid pull event");
      }
    }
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
          result.users = result.users.map(({ recoveryHash: _recoveryHash, ...account }) => account);
          return result;
        }, { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } });
        const backup = {
          schemaVersion: 5,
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
      collections.users = collections.users.map(({ recoveryHash: _recoveryHash, ...user }) => ({ ...user, sessionEpoch: randomUUID() }));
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
