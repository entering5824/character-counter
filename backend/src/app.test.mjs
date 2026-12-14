import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "./app.mjs";
import { createSessionCodec, serializeUser } from "./modules/auth/sessions.mjs";
import { createAccountsService } from "./modules/management/accounts.mjs";
import { createSessionToken, serializeUser as serializeLegacyUser, verifySessionToken } from "../legacy/auth.mjs";

const secret = "test-session-secret-for-rebuild-only-12345";

function fixture() {
  let user = { _id: "account-1", username: "alice", role: "user", password: "legacy", active: true, sessionVersion: 0 };
  const users = {
    async findByUsername(username) { return user?.username === username ? { ...user } : null; },
    async upgradeLegacyCredential({ username, expectedPassword, hashedPassword }) {
      if (user.username !== username || user.password !== expectedPassword || user.credential || user.active === false) return null;
      user = { ...user, password: hashedPassword };
      return { ...user };
    },
    async revokeSessions() { user.sessionVersion += 1; return true; },
  };
  return { users, current: () => user };
}

async function withServer(users, callback) {
  const app = createApp({ users, sessionSecret: secret, securityStore: { async charge() { return { allowed: true }; } } });
  const server = await new Promise((resolve) => { const instance = app.listen(0, "127.0.0.1", () => resolve(instance)); });
  try { await callback(`http://127.0.0.1:${server.address().port}`); }
  finally { await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
}

test("new sessions and serialized users remain compatible with the existing application", () => {
  const previousSecret = process.env.SESSION_SECRET;
  const previousTtl = process.env.SESSION_TTL_SECONDS;
  process.env.SESSION_SECRET = secret;
  process.env.SESSION_TTL_SECONDS = "28800";
  try {
    const user = { _id: "1", username: "hxrmtgenter", role: "admin", sessionVersion: 2 };
    const codec = createSessionCodec({ secret, ttlSeconds: 28800 });
    assert.equal(codec.verify(createSessionToken(user)).sub, user.username);
    assert.equal(verifySessionToken(codec.issue(user)).sub, user.username);
    assert.deepEqual(serializeUser(user), serializeLegacyUser(user));
    assert.equal(codec.verify(`${codec.issue(user)}x`), null);
  } finally {
    if (previousSecret === undefined) delete process.env.SESSION_SECRET; else process.env.SESSION_SECRET = previousSecret;
    if (previousTtl === undefined) delete process.env.SESSION_TTL_SECONDS; else process.env.SESSION_TTL_SECONDS = previousTtl;
  }
});

test("health reports whether the rebuilt backend is in integrated mode", async () => {
  const data = fixture();
  for (const [complete, expected] of [[false, false], [true, true]]) {
    const app = createApp({ users: data.users, sessionSecret: secret, complete });
    const server = await new Promise((resolve) => { const instance = app.listen(0, "127.0.0.1", () => resolve(instance)); });
    try {
      const response = await fetch(`http://127.0.0.1:${server.address().port}/health`);
      assert.deepEqual(await response.json(), { ok: true, implementation: "rebuild", complete: expected });
    } finally { await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
  }
});

test("HTTP login, session and logout", async () => {
  const data = fixture();
  await withServer(data.users, async (base) => {
    const login = await fetch(`${base}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: "alice", password: "legacy" }) });
    assert.equal(login.status, 200);
    const result = await login.json();
    assert.equal(result.user.username, "alice");
    assert.match(data.current().password, /^scrypt-v1\$/);
    assert.equal("credential" in data.current(), false);
    assert.equal("credential" in result.user, false);
    const headers = { authorization: `Bearer ${result.token}` };
    assert.equal((await fetch(`${base}/api/auth/session`, { headers })).status, 200);
    assert.equal((await fetch(`${base}/api/auth/logout`, { method: "POST", headers })).status, 204);
    assert.equal((await fetch(`${base}/api/auth/session`, { headers })).status, 401);
    assert.equal((await fetch(`${base}/api/auth/register`, { method: "POST" })).status, 503);
    assert.equal((await fetch(`${base}/api/state`)).status, 404);
  });
});

test("public registration creates only ordinary users and rejects reserved or duplicate names", async () => {
  const rows = new Map();
  const accounts = createAccountsService({ repository: { async insert(user) {
    if (rows.has(user.username)) throw Object.assign(new Error("duplicate"), { code: 11000 });
    rows.set(user.username, user); return "new-id";
  } } });
  const store = { async charge() { return { allowed: true }; }, async claimToken() { return true; } };
  const app = createApp({ users: fixture().users, accounts, sessionSecret: secret, registration: { enabled: true, store, secret: "test", hostnames: ["example.test"], verifyFetch: async () => ({ ok: true, json: async () => ({ success: true, action: "register", hostname: "example.test" }) }), log: () => {} } });
  const server = await new Promise((resolve) => { const instance = app.listen(0, "127.0.0.1", () => resolve(instance)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  let token = 0;
  const post = (payload) => fetch(`${base}/api/auth/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...payload, turnstileToken: String(++token) }) });
  try {
    const created = await post({ username: "newuser", password: "password123", role: "admin" });
    assert.equal(created.status, 201);
    assert.equal((await created.json()).user.role, "user");
    assert.match(rows.get("newuser").password, /^scrypt-v1\$/);
    assert.equal((await post({ username: "newuser", password: "password123" })).status, 409);
    assert.equal((await post({ username: "hxrmtgenter", password: "password123" })).status, 409);
    assert.equal((await post({ username: "no", password: "short" })).status, 400);
    assert.equal((await post({ username: "other", password: "password123" })).status, 201);
  } finally { await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
});

test("concurrent first logins both succeed after the legacy credential is migrated", async () => {
  const data = fixture();
  await withServer(data.users, async (base) => {
    const login = () => fetch(`${base}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: "alice", password: "legacy" }) });
    const responses = await Promise.all([login(), login()]);
    assert.deepEqual(responses.map((response) => response.status), [200, 200]);
  });
});

test("existing signed sessions are accepted and incorrect passwords fail", async () => {
  const data = fixture();
  await withServer(data.users, async (base) => {
    const codec = createSessionCodec({ secret, ttlSeconds: 28800 });
    const token = codec.issue(data.current());
    assert.equal((await fetch(`${base}/api/auth/session`, { headers: { authorization: `Bearer ${token}` } })).status, 200);
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const response = await fetch(`${base}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: "alice", password: "wrong" }) });
      assert.equal(response.status, 401);
    }
  });
});

test("stored permissions restrict active admins and never promote a user by name", () => {
  const restricted = serializeUser({ username: "other", role: "admin", permissions: ["analytics:read"] });
  assert.equal(restricted.privateCapabilities.analytics, true);
  assert.equal(restricted.privateCapabilities.operations, false);
  assert.equal(restricted.privateControl, false);
  assert.equal(serializeUser({ username: "hxrmtgenter", role: "user" }).privateControl, false);
  assert.equal(serializeUser({ role: "admin", active: false }).privateControl, false);
});
