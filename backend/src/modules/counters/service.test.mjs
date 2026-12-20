import { projectHistory } from "./events.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { createCounterService } from "./service.mjs";
import { scoreView } from "../read/read-model.mjs";
import { createApp } from "../../app.mjs";
import { createSessionCodec } from "../auth/sessions.mjs";

function fixture() {
  const docs = new Map();
  const id = (userId, game, counterId) => `${userId}:${game}:${counterId}`;
  const setPath = (obj, path, value) => {
    const keys = path.split(".");
    const last = keys.pop();
    let target = obj;
    for (const key of keys) target = target[key] ??= {};
    target[last] = structuredClone(value);
  };
  const logs = new Map();
  const received = new Set();
  const scores = {
    acknowledged: async (_scope, mutation) => received.has(mutation),
    async ensure(userId, game, counterId) {
      const key = id(userId, game, counterId);
      if (!docs.has(key)) docs.set(key, { revision: 0, summary: {}, characterScores: {}, equipmentScores: {}, history: { limited: [], standard: [] } });
    },
    async find(userId, game, counterId) { return structuredClone(docs.get(id(userId, game, counterId)) || null); },
    async compareAndSwap(filter, update, { events, clientMutationId }) {
      const doc = docs.get(id(filter.userId, filter.game, filter.counterId));
      if (!doc || doc.revision !== filter.revision) return null;
      for (const [key, value] of Object.entries(update.$set)) {
        assert.ok(!key.startsWith("history") && key !== "acknowledgedMutationIds");
        setPath(doc, key, value);
      }
      doc.revision += 1;
      if (clientMutationId) received.add(clientMutationId);
      const rows = [...events].reverse().concat(logs.get(doc) || []);
      logs.set(doc, rows);
      doc.history = await projectHistory(rows);
      return structuredClone(doc);
    },
  };
  const characters = { async findActive(_game, slug) { return slug === "hero" ? { slug, pool: "standard" } : null; } };
  return { scores, service: createCounterService({ scores, characters }) };
}

test("GI BLAS is independent of pulls, survives snapshots and resets with summary", async () => {
  const { service } = fixture();
  const scope = { userId: "alice", game: "gi" };
  const input = { ...scope, key: "blas", delta: 1 };
  await service.mutate(input);
  const saved = await service.mutate(input);
  const view = scoreView(saved, []).scores;
  assert.equal(view.blas, 2);
  assert.equal(view.win, 0);
  assert.deepEqual(view.limitedHistory, []);
  const snapshot = await service.patchMain({ ...scope, scores: view });
  assert.equal(snapshot.summary.blas, 2);
  assert.deepEqual(snapshot.characterScores, {});
  const reduced = await service.mutate({ ...input, delta: -1 });
  assert.equal(reduced.summary.blas, 1);
  const reset = await service.reset({ ...scope, scope: "summary", expectedRevision: reduced.revision, clientMutationId: "reset-gi" });
  assert.equal(reset.summary.blas, 0);
  await assert.rejects(service.mutate({ ...input, game: "zzz" }), { status: 400 });
});

test("different simultaneous mutations and reversals preserve counters and history", async () => {
  const { scores, service } = fixture();
  const input = { userId: "alice", game: "genshin", key: "hero", delta: 1 };
  await Promise.all([service.mutate({ ...input, clientMutationId: "a" }), service.mutate({ ...input, clientMutationId: "b" })]);
  await service.mutate({ ...input, delta: -1, clientMutationId: "c" });
  await service.mutate({ ...input, key: "eq:sword", delta: 2, clientMutationId: "d" });
  await service.mutate({ ...input, key: "win", delta: 3, clientMutationId: "e" });
  const result = await scores.find("alice", "gi", "default");
  assert.equal(result.characterScores.hero, 1);
  assert.deepEqual(result.history.standard, ["character:hero"]);
  assert.equal(result.equipmentScores.sword, 2);
  assert.deepEqual(result.history.limited, ["equipment:sword", "equipment:sword"]);
  assert.equal(result.summary.win, 3);
  await assert.rejects(service.mutate({ ...input, key: "missing" }), { status: 404 });
  await assert.rejects(service.mutate({ ...input, delta: 0 }), { status: 400 });
});

test("reset scopes preserve unrelated values and reject stale revisions", async () => {
  const { scores, service } = fixture();
  const input = { userId: "alice", game: "gi", key: "hero", delta: 1 };
  await service.mutate({ ...input, clientMutationId: "hero" });
  await service.mutate({ ...input, key: "win", clientMutationId: "win" });
  const base = { userId: "alice", game: "gi", scope: "summary", expectedRevision: 2, clientMutationId: "reset-summary" };
  await service.reset(base);
  await assert.rejects(service.reset(base), { status: 409 });
  let result = await scores.find("alice", "gi", "default");
  assert.equal(result.revision, 3);
  assert.equal(result.summary.win, 0);
  assert.equal(result.characterScores.hero, 1);
  assert.deepEqual(result.history.standard, ["character:hero"]);
  await assert.rejects(service.reset({ ...base, scope: "all" }), { status: 409 });
  await assert.rejects(service.reset({ ...base, clientMutationId: "stale", scope: "all" }), { status: 409 });
  await service.reset({ ...base, clientMutationId: "reset-all", scope: "all", expectedRevision: 3 });
  result = await scores.find("alice", "gi", "default");
  assert.deepEqual(result.characterScores, {});
  assert.deepEqual(result.history, { standard: [], limited: [] });
  await service.mutate({ ...input, clientMutationId: "hero-after-reset" });
  assert.deepEqual((await scores.find("alice", "gi", "default")).characterScores, { hero: 1 });
});

test("retrying an acknowledged mutation does not apply it twice", async () => {
  const { scores, service } = fixture();
  const mutation = { userId: "alice", game: "gi", key: "hero", delta: 2, clientMutationId: "retry" };
  await service.mutate(mutation);
  await service.mutate(mutation);
  const current = await scores.find("alice", "gi", "default");
  assert.equal(current.characterScores.hero, 2);
  assert.equal(current.revision, 1);
});

test("selection resets a limited card and equipment together at one revision", async () => {
  const { scores, service } = fixture();
  const base = { userId: "alice", game: "zzz" };
  await service.patchMain({ ...base, scores: {
    win: 8, miyabi: 2, "eq:shrine": 1, grace: 1, other: 1, "eq:other": 1,
    limitedHistory: ["miyabi", "other", "eq:shrine", "eq:other", "miyabi"], standardHistory: ["grace"],
  } });
  const reset = { ...base, scope: "selection", expectedRevision: 1, clientMutationId: "card", keys: ["miyabi", "eq:shrine"] };
  await assert.rejects(service.reset({ ...reset, expectedRevision: 0 }), { status: 409 });
  await assert.rejects(service.reset({ ...reset, keys: ["miyabi", "eq:bad.key"] }), { status: 400 });
  assert.equal((await scores.find("alice", "zzz", "default")).characterScores.miyabi, 2);
  const result = await service.reset(reset);
  assert.equal(result.revision, 2);
  assert.equal(result.summary.win, 8);
  assert.deepEqual(result.characterScores, { miyabi: 0, grace: 1, other: 1 });
  assert.deepEqual(result.equipmentScores, { shrine: 0, other: 1 });
  assert.deepEqual(result.history, { limited: ["character:other", "equipment:other"], standard: ["character:grace"] });
});

test("HTTP mutations require authentication and reject a stale owner", async () => {
  const { service } = fixture();
  const secret = "test-session-secret-for-rebuild-only-12345";
  const user = { _id: "alice-id", username: "alice", sessionVersion: 0 };
  const users = { findByUsername: async (name) => name === "alice" ? user : null };
  const app = createApp({ users, counters: service, sessionSecret: secret });
  const server = await new Promise((resolve) => { const instance = app.listen(0, "127.0.0.1", () => resolve(instance)); });
  const url = `http://127.0.0.1:${server.address().port}/api/counters/mutate`;
  try {
    const send = (body, token) => fetch(url, { method: "POST", headers: { "content-type": "application/json", "x-game": "gi", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
    const token = createSessionCodec({ secret, ttlSeconds: 28800 }).issue(user);
    assert.equal((await send({ key: "win", delta: 1 })).status, 401);
    assert.equal((await send({ key: "win", delta: 1, owner: "bob" }, token)).status, 409);
    const response = await send({ key: "win", delta: 1, owner: "alice", clientMutationId: "m1" }, token);
    assert.equal(response.status, 200);
    assert.equal((await response.json()).revision, 1);
  } finally { await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
});

test("snapshot compatibility accepts more than 50,000 pulls without storing an array on scores", async () => {
  const { service } = fixture();
  const result = await service.patchMain({ userId: "alice", game: "gi", scores: {
    hero: 50001, standardHistory: Array(50001).fill("hero"),
  } });
  assert.equal(result.history.standard.length, 50001);
  assert.equal(result.characterScores.hero, 50001);
});
