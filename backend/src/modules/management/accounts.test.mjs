import test from "node:test";
import assert from "node:assert/strict";
import { createAccountsService } from "./accounts.mjs";
import { createApp } from "../../app.mjs";
import { createSessionCodec } from "../auth/sessions.mjs";
import { createAuthenticationService } from "../auth/service.mjs";
import { hashPassword, isPasswordHashString } from "../auth/passwords.mjs";

function fixture() {
  const rows = [{ _id: "1", username: "hxrmtgenter", role: "admin", active: true, sessionVersion: 0, password: "secret" }, { _id: "2", username: "alice", role: "user", active: true, sessionVersion: 1, credential: { digest: "secret" } }];
  const repository = {
    list: async () => structuredClone(rows),
    insert: async (user) => { if (rows.some((item) => item.username === user.username)) throw Object.assign(new Error("duplicate"), { code: 11000 }); const id = String(rows.length + 1); rows.push({ ...structuredClone(user), _id: id }); return id; },
    update: async (name, patch) => { const user = rows.find((item) => item.username === name); if (!user) return null; Object.assign(user, patch); user.sessionVersion += 1; return structuredClone(user); },
    resetPassword: async (name, hashedPassword) => { const user = rows.find((item) => item.username === name); if (!user) return null; user.password = hashedPassword; delete user.credential; user.sessionVersion += 1; return structuredClone(user); },
  };
  return { rows, service: createAccountsService({ repository }) };
}

test("account management hides credentials, validates edits and protects the current user", async () => {
  const { rows, service } = fixture();
  const result = await service.list();
  assert.equal(JSON.stringify(result).includes("secret"), false);
  await assert.rejects(service.update("hxrmtgenter", "hxrmtgenter", { active: false }), { status: 400 });
  await assert.rejects(service.update("hxrmtgenter", "alice", { active: "false" }), { status: 400 });
  await assert.rejects(service.update("hxrmtgenter", "alice", { active: true, status: "suspended" }), { status: 400 });
  const saved = await service.update("hxrmtgenter", "alice", { status: "suspended" });
  assert.equal(saved.user.active, false);
  assert.equal(rows[1].sessionVersion, 2);
  assert.equal("credential" in saved.user, false);
  await assert.rejects(service.update("hxrmtgenter", "missing", { role: "admin" }), { status: 404 });
});

test("password reset invalidates old credentials and sessions without returning secrets", async () => {
  const { rows, service } = fixture();
  rows[1].credential = await hashPassword("old-password");
  const users = { findByUsername: async (name) => rows.find((user) => user.username === name) };
  const auth = createAuthenticationService({ users, issueSession: (user) => String(user.sessionVersion), serializeUser: (user) => ({ username: user.username }) });
  assert.equal((await auth.login({ username: "alice", password: "old-password" })).token, "1");
  // A legacy plaintext field is also removed by the reset.
  rows[1].password = "old-password"; delete rows[1].credential;
  await assert.rejects(service.resetPassword("hxrmtgenter", "hxrmtgenter", { password: "new-password" }), { status: 400 });
  await assert.rejects(service.resetPassword("hxrmtgenter", "alice", { password: "short" }), { status: 400 });
  const result = await service.resetPassword("hxrmtgenter", "alice", { password: "new-password" });
  assert.equal("credential" in result.user, false);
  assert.equal(isPasswordHashString(rows[1].password), true);
  assert.equal(rows[1].sessionVersion, 2);
  await assert.rejects(auth.login({ username: "alice", password: "old-password" }), { status: 401 });
  assert.equal((await auth.login({ username: "alice", password: "new-password" })).token, "2");
});

test("new accounts are hashed, unique and can authenticate without exposing credentials", async () => {
  const { rows, service } = fixture();
  const created = await service.create({ username: " new-user ", password: "sample-password", role: "user" });
  assert.equal(created.user.username, "new-user");
  assert.equal("credential" in created.user, false);
  const stored = rows.find((user) => user.username === "new-user");
  assert.equal(isPasswordHashString(stored.password), true);
  assert.equal("credential" in stored, false);
  const auth = createAuthenticationService({ users: { findByUsername: async (username) => rows.find((item) => item.username === username) }, issueSession: () => "token", serializeUser: (user) => ({ username: user.username }) });
  assert.deepEqual(await auth.login({ username: "new-user", password: "sample-password" }), { user: { username: "new-user" }, token: "token" });
  await assert.rejects(service.create({ username: "new-user", password: "sample-password" }), { status: 409 });
  await assert.rejects(service.create({ username: "invalid user", password: "sample-password" }), { status: 400 });
  await assert.rejects(service.create({ username: "valid", password: "short" }), { status: 400 });
});

test("account endpoints deny other users and a status change revokes existing sessions", async () => {
  const { rows, service } = fixture();
  const users = { findByUsername: async (name) => rows.find((user) => user.username === name) };
  const secret = "test-session-secret-for-rebuild-only-12345";
  const codec = createSessionCodec({ secret, ttlSeconds: 28800 });
  const ownerToken = codec.issue(rows[0]); const aliceToken = codec.issue(rows[1]);
  const app = createApp({ users, accounts: service, sessionSecret: secret });
  const server = await new Promise((resolve) => { const instance = app.listen(0, "127.0.0.1", () => resolve(instance)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    assert.equal((await fetch(`${base}/api/admin/users`, { headers: { authorization: `Bearer ${aliceToken}` } })).status, 403);
    assert.equal((await fetch(`${base}/api/admin/users`, { method: "POST", headers: { authorization: `Bearer ${aliceToken}`, "content-type": "application/json" }, body: JSON.stringify({ username: "other", password: "sample-password" }) })).status, 403);
    assert.equal((await fetch(`${base}/api/admin/users/hxrmtgenter/password`, { method: "POST", headers: { authorization: `Bearer ${aliceToken}`, "content-type": "application/json" }, body: JSON.stringify({ password: "sample-password" }) })).status, 403);
    const response = await fetch(`${base}/api/admin/moderation/owners/alice`, { method: "PATCH", headers: { authorization: `Bearer ${ownerToken}`, "content-type": "application/json" }, body: JSON.stringify({ role: "admin" }) });
    assert.equal(response.status, 200);
    assert.equal((await fetch(`${base}/api/auth/session`, { headers: { authorization: `Bearer ${aliceToken}` } })).status, 401);
  } finally { await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
});
