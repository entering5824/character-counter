import { createSecurityStore } from "./modules/auth/security-store.mjs";
import test from "node:test";
import { get } from "node:http";
import assert from "node:assert/strict";
import { createApp } from "./app.mjs";
import { createSessionCodec, serializeUser } from "./modules/auth/sessions.mjs";
import { createAccountsService } from "./modules/management/accounts.mjs";
import { hashPasswordString } from "./modules/auth/passwords.mjs";

const fixtureHash = await hashPasswordString("fixture-passphrase");

const secret = "test-session-secret-for-rebuild-only-12345";

function fixture() {
  const user = { _id: "account-1", username: "alice", role: "user", password: fixtureHash, active: true, sessionVersion: 0 };
  const users = {
    async findByUsername(username) { return user?.username === username ? { ...user } : null; },
    async revokeSessions() { user.sessionVersion += 1; return true; },
  };
  return { users, current: () => user };
}

async function withServer(users, callback, trustProxy = false) {
  const app = createApp({ users, trustProxy, sessionSecret: secret, securityStore: { async charge() { return { allowed: true }; } } });
  const server = await new Promise((resolve) => { const instance = app.listen(0, "127.0.0.1", () => resolve(instance)); });
  try { await callback(`http://127.0.0.1:${server.address().port}`); }
  finally { await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
}

test("session signatures protect identity and access is limited to active admins", () => {
  const user = { username: "alice", role: "admin", sessionVersion: 2 };
  const codec = createSessionCodec({ secret, ttlSeconds: 28800 });
  const token = codec.issue(user);
  assert.equal(codec.verify(token).sub, user.username);
  assert.equal(codec.verify(token + "x"), null);
  assert.equal(serializeUser(user).privateControl, true);
  assert.equal(serializeUser({ ...user, active: false }).privateControl, false);
  assert.equal(serializeUser({ ...user, permissions: [] }).privateControl, false);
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
    const login = await fetch(`${base}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: "alice", password: "fixture-passphrase" }) });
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

test("concurrent logins both succeed with the stored hash", async () => {
  const data = fixture();
  await withServer(data.users, async (base) => {
    const login = () => fetch(`${base}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: "alice", password: "fixture-passphrase" }) });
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

test("shared Wi-Fi allows repeated successes while retaining earlier failures", async () => {
  const counts = new Map();
  const securityStore = createSecurityStore({
    async findOneAndUpdate({ _id }, update) {
      const count = (counts.get(_id) || 0) + update.$inc.count;
      counts.set(_id, count);
      return { count };
    },
    async updateOne({ _id }, update) {
      counts.set(_id, counts.get(_id) + update.$inc.count);
    },
  }, { now: () => 1000 });
  const app = createApp({ users: fixture().users, sessionSecret: secret, securityStore });
  const server = await new Promise(resolve => { const s = app.listen(0, "127.0.0.1", () => resolve(s)); });
  const post = password => fetch(`http://127.0.0.1:${server.address().port}/api/auth/login`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "alice", password }),
  });
  try {
    for (let i = 0; i < 4; i++) assert.equal((await post("wrongpass")).status, 401);
    for (let i = 0; i < 7; i++) assert.equal((await post("fixture-passphrase")).status, 200);
    assert.equal((await post("wrongpass")).status, 401);
    assert.equal((await post("wrongpass")).status, 429);
  } finally { await new Promise(resolve => server.close(resolve)); }
});

test("login isolates one IP and accepts verified login after distributed attempts", async () => {
  const counts = new Map();
  const tokens = new Set();
  const securityStore = {
    async charge(scope, subject, limit) {
      const key = scope + ":" + subject;
      const count = (counts.get(key) || 0) + 1;
      counts.set(key, count);
      return { allowed: count <= limit, retryAfter: 30, release: () => counts.set(key, counts.get(key) - 1) };
    },
    async claimToken(token) {
      if (tokens.has(token)) return false;
      tokens.add(token);
      return true;
    },
  };
  const registration = {
    secret: "test", hostnames: ["example.test"], log() {},
    async verifyFetch(_, options) {
      const token = JSON.parse(options.body).response;
      return { ok: true, json: async () => ({ success: true, action: token === "register" ? "register" : "login", hostname: token === "foreign" ? "other.test" : "example.test" }) };
    },
  };
  const app = createApp({ users: fixture().users, sessionSecret: secret, securityStore, registration, trustProxy: 1 });
  const server = await new Promise(resolve => { const s = app.listen(0, "127.0.0.1", () => resolve(s)); });
  const post = (ip, password = "wrongpass", turnstileToken) => fetch(`http://127.0.0.1:${server.address().port}/api/auth/login`, {
    method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "192.0.2." + ip },
    body: JSON.stringify({ username: "alice", password, turnstileToken }),
  });
  try {
    for (let i = 0; i < 1200; i++) {
      const response = await post(1);
      assert.equal(response.status, i < 5 ? 401 : 429);
      await response.arrayBuffer();
    }
    assert.equal(counts.get("login-global:global"), 40);
    assert.equal(counts.get("login-account:alice"), 5);
    const correct = "fixture-passphrase";
    assert.equal((await post(2, correct)).status, 200);
    for (let i = 0; i < 14; i++) assert.equal((await post(3 + i)).status, 401);
    assert.equal(counts.get("login-global:global"), 55);
    const challenge = await post(2, correct);
    assert.equal(challenge.status, 403);
    assert.equal((await challenge.json()).code, "TURNSTILE_REQUIRED");
    assert.equal((await post(2, correct, "register")).status, 403);
    assert.equal((await post(2, correct, "foreign")).status, 403);
    for (let i = 0; i < 7; i++) {
      assert.equal((await post(2, correct, "valid" + i)).status, 200);
    }
    assert.equal((await post(17, correct, "valid0")).status, 403);
    counts.set("login-global:global", 1200);
    assert.equal((await post(18, correct)).status, 429);
  } finally { await new Promise(resolve => server.close(resolve)); }
});

test("password changes revoke sessions and recovery codes work only once", async () => {
  const { users, current } = fixture();
  const user = current();
  const { createUsersRepository } = await import("./modules/auth/users-repository.mjs");
  users.updateSecret = createUsersRepository({ async updateOne(filter, changes) {
    assert.ok(Object.hasOwn(filter, "recoveryHash"));
    if (filter.sessionVersion !== user.sessionVersion || filter.recoveryHash !== (user.recoveryHash ?? null)) return { matchedCount: 0 };
    Object.assign(user, changes.$set);
    for (const key of Object.keys(changes.$unset || {})) delete user[key];
    user.sessionVersion += changes.$inc?.sessionVersion || 0;
    return { matchedCount: 1 };
  } }).updateSecret;
  await withServer(users, async base => {
    const issue = () => createSessionCodec({ secret, ttlSeconds: 28800 }).issue(user);
    const token = issue();
    const post = (action, password, newPassword, bearer = token, username = "alice") => fetch(base + "/api/auth/password/" + action, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + bearer },
      body: JSON.stringify({ username, password, newPassword }),
    });
    assert.equal((await post("code", "wrong")).status, 403);
    assert.equal((await post("code", "fixture-passphrase", null, "")).status, 401);
    assert.equal((await post("code", "fixture-passphrase")).status, 200);
    assert.ok(user.recoveryHash);
    assert.equal((await post("change", "wrong", "changed-pass")).status, 403);
    assert.equal((await post("change", "fixture-passphrase", "changed-pass")).status, 200);
    assert.equal("recoveryHash" in user, false);
    assert.equal((await post("code", "changed-pass")).status, 401);
    const { code } = await (await post("code", "changed-pass", null, issue())).json();
    assert.ok(code);
    assert.notEqual(user.recoveryHash, code);
    const missing = await post("recover", code, "recovered-pass", "", "missing");
    const wrong = await post("recover", "wrong", "recovered-pass", "");
    assert.equal(missing.status, 403);
    assert.equal(wrong.status, 403);
    assert.deepEqual(await missing.json(), await wrong.json());
    const results = await Promise.all([post("recover", code, "recovered-pass", ""), post("recover", code, "other-pass", "")]);
    assert.deepEqual(results.map(response => response.status).sort(), [200, 403]);
    assert.equal((await post("recover", code, "another-pass", "")).status, 403);
  });
});

test("browser sessions require their matching HttpOnly cookie and selector", async () => {
  await withServer(fixture().users, async base => {
    const login = async mode => {
      const response = await fetch(base + "/api/auth/login", {
        method: "POST", headers: { "content-type": "application/json", "X-Session-Mode": mode },
        body: JSON.stringify({ username: "alice", password: "fixture-passphrase" }),
      });
      assert.equal(response.status, 200);
      const { token } = await response.json();
      assert.match(token, /^cc_[a-f0-9]{32}$/);
      const header = response.headers.get("set-cookie");
      assert.match(header, /HttpOnly/);
      assert.match(header, /SameSite=Strict/);
      assert.equal(header.includes("Max-Age=28800"), mode === "remember");
      return { authorization: "Bearer " + token, cookie: header.split(";")[0] };
    };
    const first = await login("browser");
    const second = await login("remember");
    assert.notEqual(first.authorization, second.authorization);
    const session = async headers => (await fetch(base + "/api/auth/session", { headers })).status;
    assert.equal(await session({ cookie: first.cookie }), 401);
    assert.equal(await session({ authorization: first.authorization }), 401);
    assert.equal(await session({ ...first, cookie: second.cookie }), 401);
    const cookieValue = first.cookie.split("=")[1];
    assert.equal(await session({ authorization: "Bearer " + cookieValue }), 401);
    assert.equal(await session({ ...second, cookie: second.cookie.split("=")[0] + "=" + cookieValue }), 401);
    assert.equal(await session({ ...first, "Sec-Fetch-Site": "cross-site" }), 401);
    assert.equal(await session({ ...first, cookie: second.cookie + "; " + first.cookie }), 200);
    assert.equal(await session(second), 200);
    const logout = await fetch(base + "/api/auth/logout", { method: "POST", headers: first });
    assert.equal(logout.status, 204);
    assert.match(logout.headers.get("set-cookie"), /Expires=Thu, 01 Jan 1970/);
    assert.equal(await session(first), 401);
    assert.equal(await session(second), 401);
  });
});

test("HSTS covers the Render TLS host without trusting forwarded headers on localhost", async t => {
  const app = createApp({ users: fixture().users, sessionSecret: secret, tlsEdgeHost: "sample.onrender.com" });
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await new Promise(resolve => server.once("listening", resolve));
  const url = "http://127.0.0.1:" + server.address().port + "/health";
  const hsts = host => new Promise((resolve, reject) => {
    get(url, { headers: { host, "x-forwarded-proto": "https" } }, res => {
      res.resume();
      resolve(res.headers["strict-transport-security"]);
    }).on("error", reject);
  });
  assert.equal(await hsts("sample.onrender.com"), "max-age=86400");
  assert.equal(await hsts("localhost"), undefined);
  assert.equal(await hsts("other.onrender.com"), undefined);
});

test("HTTPS browser credentials are host-only and secure behind a trusted proxy", async () => {
  await withServer(fixture().users, async base => {
    const response = await fetch(base + "/api/auth/login", {
      method: "POST", headers: { "content-type": "application/json", "X-Session-Mode": "browser",
        "X-Forwarded-Proto": "https" },
      body: JSON.stringify({ username: "alice", password: "fixture-passphrase" }),
    });
    assert.equal(response.status, 200);
    const cookie = response.headers.get("set-cookie");
    assert.match(cookie, /^__Host-cc_[a-f0-9]{32}=/);
    assert.match(cookie, /; Secure/);
    assert.match(cookie, /; Path=\//);
    assert.doesNotMatch(cookie, /; Domain=/i);
    assert.equal(response.headers.get("strict-transport-security"), "max-age=86400");
  }, true);
});
