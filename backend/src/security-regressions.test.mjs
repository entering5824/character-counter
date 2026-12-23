import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "./app.mjs";
import { createSessionCodec } from "./modules/auth/sessions.mjs";

const secret = "test-secret-at-least-32-characters-long";
async function withServer(app, run) {
  const server = await new Promise((resolve) => { const listener = app.listen(0, "127.0.0.1", () => resolve(listener)); });
  try { await run(`http://127.0.0.1:${server.address().port}`); }
  finally { await new Promise((resolve) => server.close(resolve)); }
}

test("malformed login requests fail and large restore requires authorization", async () => {
  const app = createApp({ users: { findByUsername: async () => null }, sessionSecret: secret, bodyLimit: "1kb" });
  await withServer(app, async (base) => {
    const malformed = () => fetch(`${base}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: "{" });
    for (let n = 0; n < 10; n += 1) assert.equal((await malformed()).status, 400);
    const body = JSON.stringify({ data: "x".repeat(20000) });
    assert.equal((await fetch(`${base}/api/AUTH/REGISTER/`, { method: "POST", headers: { "content-type": "application/json" }, body })).status, 413);
    assert.equal((await fetch(`${base}/api/admin/ops/backup/restore`, { method: "POST", headers: { "content-type": "application/json" }, body })).status, 401);
  });
});

test("restore epoch rejects old sessions while newly issued sessions work", async () => {
  const user = { username: "alice", sessionVersion: 3, active: true };
  const codec = createSessionCodec({ secret, ttlSeconds: 28800 });
  const oldToken = codec.issue(user);
  const app = createApp({ users: { findByUsername: async () => user }, sessionSecret: secret });
  await withServer(app, async (base) => {
    const session = (token) => fetch(`${base}/api/auth/session`, { headers: { authorization: `Bearer ${token}` } });
    assert.equal((await session(oldToken)).status, 200);
    user.sessionEpoch = "fresh-restored-epoch";
    assert.equal((await session(oldToken)).status, 401);
    assert.equal((await session(codec.issue(user))).status, 200);
  });
});

test("readiness reports dependency failure", async () => {
  let healthy = true;
  const app = createApp({ users: {}, sessionSecret: secret, readiness: async () => { if (!healthy) throw new Error("offline"); } });
  await withServer(app, async (base) => {
    assert.equal((await fetch(`${base}/ready`)).status, 200);
    healthy = false;
    assert.equal((await fetch(`${base}/ready`)).status, 503);
    assert.equal((await fetch(`${base}/health`)).status, 200);
  });
});

test("roster writes require a revision", async () => {
  const owner = { _id: "owner", username: "hxrmtgenter", role: "admin", sessionVersion: 0 };
  const users = { findByUsername: async () => owner };
  const readModel = { catalog: async () => ({}), state: async () => ({}) };
  let revision;
  const roster = { replace: async (_game, _selection, _actor, expected) => { revision = expected; return { revision: expected + 1 }; } };
  const counters = { getOrCreate: async () => ({ revision: 1 }) };
  const app = createApp({ users, readModel, roster, counters, sessionSecret: secret });
  const token = createSessionCodec({ secret, ttlSeconds: 28800 }).issue(owner);
  await withServer(app, async (base) => {
    const patch = (payload) => fetch(`${base}/api/main`, { method: "PATCH", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(payload) });
    assert.equal((await patch({ selected: [] })).status, 400);
    assert.equal((await patch({ selected: [], expectedPoolRevision: 3 })).status, 200);
    assert.equal(revision, 3);
  });
});

test("watchdog separates stream and API degradation from readiness", async () => {
  let down = true;
  const app = createApp({ users: {}, sessionSecret: secret, obsStream: { degraded: () => down } });
  await withServer(app, async base => {
    const status = () => fetch(base + "/status");
    assert.deepEqual(await (await status()).json(), { obs: false, api: true });
    down = false;
    assert.equal((await status()).status, 200);
    for (let i = 0; i < 5; i++) assert.equal((await fetch(base + "/api/auth/login", { method: "POST" })).status, 503);
    assert.equal((await status()).status, 503);
    assert.deepEqual(await (await status()).json(), { obs: true, api: false });
    assert.equal((await fetch(base + "/ready")).status, 200);
  });
});
