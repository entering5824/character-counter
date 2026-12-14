import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "./app.mjs";

test("registration rejects invalid inputs, replay and excess attempts before account creation", async () => {
  let creates = 0;
  const logs = [];
  const counts = new Map(); const tokens = new Set();
  const store = { async charge(scope, subject, limit) { const key = `${scope}:${subject}`; const count = (counts.get(key) || 0) + 1; counts.set(key, count); return { allowed: count <= limit, retryAfter: 900 }; }, async claimToken(token) { if (tokens.has(token)) return false; tokens.add(token); return true; } };
  const app = createApp({ users: {}, accounts: { async create() { creates++; return { user: {} }; } }, sessionSecret: "test-session-secret-for-rebuild-only-12345", registration: { enabled: true, store, secret: "secret", hostnames: ["example.test"], log: (entry) => logs.push(entry), verifyFetch: async () => ({ ok: true, json: async () => ({ success: true, hostname: "example.test", action: "register" }) }) } });
  const server = await new Promise((resolve) => { const s = app.listen(0, "127.0.0.1", () => resolve(s)); });
  const post = (body) => fetch(`http://127.0.0.1:${server.address().port}/api/auth/register`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": Math.random().toString() }, body: JSON.stringify(body) });
  try {
    const valid = { username: "testuser", password: "password123", turnstileToken: "unique-token" };
    assert.equal((await post({ ...valid, username: "!" })).status, 400);
    assert.equal((await post(valid)).status, 201);
    assert.equal((await post(valid)).status, 400);
    assert.equal((await post({ ...valid, turnstileToken: "two" })).status, 201);
    assert.equal((await post({ ...valid, turnstileToken: "three" })).status, 201);
    assert.equal((await post({ ...valid, turnstileToken: "four" })).status, 429);
    assert.equal(creates, 3);
    assert.ok(logs.some((entry) => entry.reason === "replay"));
    assert.ok(!JSON.stringify(logs).includes("password123"));
    assert.ok(!JSON.stringify(logs).includes("unique-token"));
  } finally { await new Promise((resolve) => server.close(resolve)); }
});

test("registration fails closed if Turnstile is not configured", async () => {
  const app = createApp({ users: {}, accounts: { create() { throw Error("must not run"); } }, sessionSecret: "test-session-secret-for-rebuild-only-12345", registration: { log: () => {} } });
  const server = await new Promise((resolve) => { const s = app.listen(0, "127.0.0.1", () => resolve(s)); });
  try { assert.equal((await fetch(`http://127.0.0.1:${server.address().port}/api/auth/register`, { method: "POST" })).status, 503); }
  finally { await new Promise((resolve) => server.close(resolve)); }
});

test("login applies shared account throttling and fails closed on store errors", async () => {
  const counts = new Map(); let unavailable = false;
  const store = { async charge(scope, subject, limit) { if (unavailable) throw Error("offline"); const key = `${scope}:${subject}`; const count = (counts.get(key) || 0) + 1; counts.set(key, count); return { allowed: count <= (scope === "login-account" ? 2 : limit), retryAfter: 30 }; } };
  const app = createApp({ users: { async findByUsername() { return null; } }, securityStore: store, sessionSecret: "test-session-secret-for-rebuild-only-12345" });
  const server = await new Promise((resolve) => { const s = app.listen(0, "127.0.0.1", () => resolve(s)); });
  const post = (username) => fetch(`http://127.0.0.1:${server.address().port}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username, password: "wrongpass" }) });
  try {
    assert.equal((await post("missing")).status, 401);
    assert.equal((await post("missing")).status, 401);
    assert.equal((await post("missing")).status, 429);
    unavailable = true;
    assert.equal((await post("other")).status, 503);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});

test("invalid Turnstile result and a failed security store never create an account", async () => {
  let creates = 0; let offline = false;
  const store = { async charge() { if (offline) throw Error("offline"); return { allowed: true }; }, async claimToken() { return true; } };
  const app = createApp({ users: {}, accounts: { async create() { creates++; } }, sessionSecret: "test-session-secret-for-rebuild-only-12345", registration: { enabled: true, store, secret: "test", hostnames: ["example.test"], log: () => {}, verifyFetch: async () => ({ ok: true, json: async () => ({ success: false, "error-codes": ["timeout-or-duplicate"] }) }) } });
  const server = await new Promise((resolve) => { const s = app.listen(0, "127.0.0.1", () => resolve(s)); });
  const post = () => fetch(`http://127.0.0.1:${server.address().port}/api/auth/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: "validuser", password: "password123", turnstileToken: "invalid" }) });
  try { assert.equal((await post()).status, 400); offline = true; assert.equal((await post()).status, 503); assert.equal(creates, 0); }
  finally { await new Promise((resolve) => server.close(resolve)); }
});

test("proxy trust ignores forged leftmost addresses and global limit precedes subject state", async () => {
  const seen = []; let blocked = false;
  const store = { async charge(scope, subject) { seen.push([scope, subject]); return { allowed: !blocked, retryAfter: 60 }; }, async claimToken() { throw Error("must not claim invalid input"); } };
  const app = createApp({ users: {}, accounts: {}, securityStore: store, trustProxy: 1, sessionSecret: "test-session-secret-for-rebuild-only-12345", registration: { enabled: true, secret: "test", hostnames: ["example.test"], log: () => {} } });
  const server = await new Promise((resolve) => { const s = app.listen(0, "127.0.0.1", () => resolve(s)); });
  const post = (header) => fetch(`http://127.0.0.1:${server.address().port}/api/auth/register`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": header }, body: "{}" });
  try {
    assert.equal((await post("198.51.100.1, 203.0.113.7")).status, 400);
    assert.equal((await post("198.51.100.2, 203.0.113.7")).status, 400);
    assert.deepEqual(seen.filter(([scope]) => scope === "register-ip").map(([, ip]) => ip), ["203.0.113.7", "203.0.113.7"]);
    seen.length = 0; blocked = true;
    assert.equal((await post("198.51.100.3, 203.0.113.7")).status, 429);
    assert.deepEqual(seen.map(([scope]) => scope), ["register-global"]);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});

test("Turnstile action and hostname must match before account creation", async () => {
  let result; let creates = 0;
  const store = { async charge() { return { allowed: true }; }, async claimToken() { return true; } };
  const app = createApp({ users: {}, accounts: { async create() { creates++; } }, securityStore: store, sessionSecret: "test-session-secret-for-rebuild-only-12345", registration: { enabled: true, secret: "test", hostnames: ["example.test"], log: () => {}, verifyFetch: async () => ({ ok: true, json: async () => result }) } });
  const server = await new Promise((resolve) => { const s = app.listen(0, "127.0.0.1", () => resolve(s)); });
  try {
    for (result of [{ success: true, action: "login", hostname: "example.test" }, { success: true, action: "register", hostname: "evil.test" }]) {
      const response = await fetch(`http://127.0.0.1:${server.address().port}/api/auth/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: "validuser", password: "password123", turnstileToken: "token" }) });
      assert.equal(response.status, 400);
    }
    assert.equal(creates, 0);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});
