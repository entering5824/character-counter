import test from "node:test";
import assert from "node:assert/strict";
import { BSON, ObjectId } from "mongodb";
import { createBackupService } from "./backup.mjs";
import { createApp } from "../../app.mjs";
import { createSessionCodec } from "../auth/sessions.mjs";

function fixture({ missing = false, failRead = false } = {}) {
  const records = { users: [{ _id: new ObjectId("507f1f77bcf86cd799439011"), username: "alice", password: "legacy", recoveryHash: "hidden", createdAt: new Date("2025-01-02T00:00:00Z") }], characters: [{ slug: "hero" }], scores: [{ revision: 2 }], pull_events: [], mutation_receipts: [] };
  let closed = false, options;
  const db = { databaseName: "test", listCollections: () => ({ toArray: async () => Object.keys(records).filter((name) => !missing || name !== "scores").map((name) => ({ name })) }), collection: (name) => ({ find: (_query, opts) => ({ toArray: async () => { assert.ok(opts.session); if (failRead && name === "scores") throw new Error("read failed"); return records[name]; } }) }) };
  const client = { startSession: () => ({ withTransaction: async (fn, value) => { options = value; return fn(); }, endSession: async () => { closed = true; } }) };
  return { service: createBackupService({ db, client, now: () => new Date("2026-01-01T00:00:00Z") }), state: () => ({ closed, options }) };
}

test("backup exports canonical MongoDB types from one snapshot and records its limits", async () => {
  const data = fixture();
  const result = await data.service.exportRecords();
  assert.equal(JSON.stringify(result.collections).includes("recoveryHash"), false);
  const restored = BSON.EJSON.deserialize(result.collections, { relaxed: false });
  assert.equal(restored.users[0]._id.toString(), "507f1f77bcf86cd799439011");
  assert.equal(restored.users[0].createdAt.toISOString(), "2025-01-02T00:00:00.000Z");
  assert.equal(restored.users[0].password, "legacy");
  assert.deepEqual(result.counts, { users: 1, characters: 1, scores: 1, pull_events: 0, mutation_receipts: 0 });
  assert.equal(result.includesCredentials, true);
  assert.equal(result.includesStorageFiles, false);
  assert.equal(result.includesIndexes, false);
  assert.equal(data.state().options.readConcern.level, "snapshot");
  assert.equal(data.state().closed, true);
});

test("backup refuses incomplete collections or a failed read", async () => {
  await assert.rejects(fixture({ missing: true }).service.exportRecords(), /missing/);
  const data = fixture({ failRead: true });
  await assert.rejects(data.service.exportRecords(), /read failed/);
  assert.equal(data.state().closed, true);
});

test("export refuses a file larger than the restore limit", async () => {
  const names = ["users", "characters", "scores", "pull_events", "mutation_receipts"];
  const db = { databaseName: "test", listCollections: () => ({ toArray: async () => names.map((name) => ({ name })) }), collection: (name) => ({ find: () => ({ toArray: async () => name === "scores" ? [{ value: "x".repeat(45 * 1024 * 1024) }] : [] }) }) };
  const client = { startSession: () => ({ withTransaction: async (fn) => fn(), endSession: async () => {} }) };
  await assert.rejects(createBackupService({ db, client }).exportRecords(), { status: 413 });
});

test("restore rotates each user's session epoch on every restore", async () => {
  const restored = {};
  const db = { databaseName: "test", collection: (name) => ({ countDocuments: async () => restored[name]?.length || 0, deleteMany: async () => {}, insertMany: async (docs) => { restored[name] = docs; } }) };
  const client = { startSession: () => ({ withTransaction: async (fn) => fn(), endSession: async () => {} }) };
  const service = createBackupService({ db, client });
  const users = [{ _id: new ObjectId(), username: "alice", role: "admin", sessionVersion: 3, sessionEpoch: "old", recoveryHash: "retired" }];
  const backup = { schemaVersion: 3, format: "mongodb-canonical-ejson", counts: { users: 1, characters: 0, scores: 0 }, collections: BSON.EJSON.serialize({ users, characters: [], scores: [] }, { relaxed: false }) };
  await service.restoreRecords(backup, "test");
  assert.equal("recoveryHash" in restored.users[0], false);
  const first = restored.users[0].sessionEpoch;
  assert.notEqual(first, "old");
  await service.restoreRecords(backup, "test");
  assert.notEqual(restored.users[0].sessionEpoch, first);
});

test("backup endpoint is restricted to operations capability", async () => {
  const secret = "test-session-secret-for-rebuild-only-12345";
  const owner = { username: "hxrmtgenter", role: "admin", sessionVersion: 0 };
  const other = { username: "alice", role: "user", sessionVersion: 0 };
  const users = { findByUsername: async (name) => [owner, other].find((user) => user.username === name) };
  const app = createApp({ users, backup: fixture().service, sessionSecret: secret });
  const server = await new Promise((resolve) => { const instance = app.listen(0, "127.0.0.1", () => resolve(instance)); });
  const url = `http://127.0.0.1:${server.address().port}/api/admin/ops/backup`;
  const codec = createSessionCodec({ secret, ttlSeconds: 28800 });
  try {
    assert.equal((await fetch(url)).status, 401);
    assert.equal((await fetch(url, { headers: { authorization: `Bearer ${codec.issue(other)}` } })).status, 403);
    const response = await fetch(url, { headers: { authorization: `Bearer ${codec.issue(owner)}` } });
    assert.equal(response.status, 200);
    assert.match(response.headers.get("cache-control"), /no-store/);
    assert.equal((await response.json()).includesCredentials, true);
  } finally { await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
});

test("legacy extra collections are ignored without changing score ownership", async () => {
  const users = [{ _id:new ObjectId(), username:"control", role:"admin" }];
  const scores = [{ _id:new ObjectId(), userId:new ObjectId(), game:"zzz", characterScores:{ historical:2 }, equipmentScores:{ extra:1 } }];
  const data = { users, scores, characters:[], obsolete:[{ old:true }] };
  const backup = { schemaVersion:4, format:"mongodb-canonical-ejson", counts:{ users:1,scores:1,characters:0 }, collections:BSON.EJSON.serialize(data,{relaxed:false}) };
  const db = { databaseName:"test",collection:name => {
    assert.notEqual(name,"obsolete");
    return {countDocuments:async()=>0};
  } };
  const service = createBackupService({ db });
  const preview = await service.previewRestore(backup);
  assert.deepEqual(preview.ignored,["obsolete"]);
  assert.equal(preview.warnings[0].owner,null);
  assert.deepEqual(preview.warnings[0].characters,["historical"]);
  assert.deepEqual(preview.warnings[0].equipment,["extra"]);
  backup.counts.scores = 2;
  await assert.rejects(service.previewRestore(backup),{status:400});
});
