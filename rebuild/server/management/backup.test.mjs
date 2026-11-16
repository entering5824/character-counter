import test from "node:test";
import assert from "node:assert/strict";
import { BSON, ObjectId } from "mongodb";
import { createBackupService } from "./backup.mjs";
import { createApp } from "../app.mjs";
import { createSessionCodec } from "../auth/sessions.mjs";

function fixture({ missing = false, failRead = false } = {}) {
  const records = { users: [{ _id: new ObjectId("507f1f77bcf86cd799439011"), username: "alice", password: "legacy", createdAt: new Date("2025-01-02T00:00:00Z") }], characters: [{ slug: "hero" }], scores: [{ revision: 2 }] };
  let closed = false, options;
  const db = { databaseName: "test", listCollections: () => ({ toArray: async () => Object.keys(records).filter((name) => !missing || name !== "scores").map((name) => ({ name })) }), collection: (name) => ({ find: (_query, opts) => ({ toArray: async () => { assert.ok(opts.session); if (failRead && name === "scores") throw new Error("read failed"); return records[name]; } }) }) };
  const client = { startSession: () => ({ withTransaction: async (fn, value) => { options = value; return fn(); }, endSession: async () => { closed = true; } }) };
  return { service: createBackupService({ db, client, now: () => new Date("2026-01-01T00:00:00Z") }), state: () => ({ closed, options }) };
}

test("backup exports canonical MongoDB types from one snapshot and records its limits", async () => {
  const data = fixture();
  const result = await data.service.exportRecords();
  const restored = BSON.EJSON.deserialize(result.collections, { relaxed: false });
  assert.equal(restored.users[0]._id.toString(), "507f1f77bcf86cd799439011");
  assert.equal(restored.users[0].createdAt.toISOString(), "2025-01-02T00:00:00.000Z");
  assert.equal(restored.users[0].password, "legacy");
  assert.deepEqual(result.counts, { users: 1, characters: 1, scores: 1 });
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

test("backup endpoint is restricted to operations capability", async () => {
  const secret = "test-session-secret-for-rebuild-only-12345";
  const owner = { username: "hxrmtgenter", sessionVersion: 0 };
  const other = { username: "alice", role: "admin", sessionVersion: 0 };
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
