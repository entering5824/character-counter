import test from "node:test";
import assert from "node:assert/strict";
import { createManagementService } from "./management.mjs";
import { createApp } from "../../app.mjs";
import { createSessionCodec } from "../auth/sessions.mjs";

test("analytics preserves snapshot semantics, filters and empty-owner isolation", async () => {
  /** @type {{ $match: { userId: unknown, updatedAt: { $lte: Date } } }[]} */
  let pipeline;
  const service = createManagementService({ repository: {
    findOwner: async (name) => name === "alice" ? { _id: "alice-id" } : null,
    aggregate: async (value) => { pipeline = value; return [{ total: [{ count: 2 }], games: [{ _id: "gi", total: 5 }], daily: [{ _id: "2026-01-01", count: 1 }], owners: [{ _id: "alice", total: 5 }] }]; },
  } });
  const result = await service.summary({ game: "genshin", owner: "alice", startDate: "2026-01-01", endDate: "2026-01-02" });
  assert.equal(result.scoreSnapshotCount, 2);
  assert.deepEqual(result.totalScoreByGame, { zzz: 0, gi: 5, hsr: 0, ww: 0 });
  assert.deepEqual(result.dailySnapshotOwners, [{ date: "2026-01-01", count: 1 }]);
  assert.equal(pipeline[0].$match.userId, "alice-id");
  assert.equal(pipeline[0].$match.updatedAt.$lte.toISOString(), "2026-01-02T23:59:59.999Z");
  await service.summary({ owner: "missing" });
  assert.deepEqual(pipeline[0].$match.userId, { $in: [] });
  await assert.rejects(service.summary({ startDate: "2026-02-30" }), { status: 400 });
  await assert.rejects(service.summary({ startDate: "2026-02-01", endDate: "2026-01-01" }), { status: 400 });
});

test("analytics and health endpoints enforce their private capabilities", async () => {
  const secret = "test-session-secret-for-rebuild-only-12345";
  const owner = { username: "hxrmtgenter", role: "admin", sessionVersion: 0 };
  const other = { username: "alice", role: "user", sessionVersion: 0 };
  const users = { findByUsername: async (name) => [owner, other].find((user) => user.username === name) };
  const management = createManagementService({ repository: { databaseName: "test", count: async () => 2, aggregate: async () => [{}] } });
  const app = createApp({ users, management, sessionSecret: secret });
  const server = await new Promise((resolve) => { const instance = app.listen(0, "127.0.0.1", () => resolve(instance)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const codec = createSessionCodec({ secret, ttlSeconds: 28800 });
  try {
    for (const path of ["/api/admin/analytics/summary", "/api/admin/ops/health"]) {
      assert.equal((await fetch(base + path)).status, 401);
      assert.equal((await fetch(base + path, { headers: { authorization: `Bearer ${codec.issue(other)}` } })).status, 403);
      assert.equal((await fetch(base + path, { headers: { authorization: `Bearer ${codec.issue(owner)}` } })).status, 200);
    }
  } finally { await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
});
