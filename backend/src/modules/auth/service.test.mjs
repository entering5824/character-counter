import test from "node:test";
import assert from "node:assert/strict";
import { createAuthenticationService } from "./service.mjs";
import { hashPassword, hashPasswordString, verifyPassword } from "./passwords.mjs";

test("password hashes are salted, verify correctly, and reject malformed records", async () => {
  const first = await hashPassword("correct horse");
  const second = await hashPassword("correct horse");
  assert.notEqual(first.salt, second.salt);
  assert.equal(await verifyPassword("correct horse", first), true);
  assert.equal(await verifyPassword("incorrect", first), false);
  assert.equal(await verifyPassword("correct horse", { ...first, digest: "bad" }), false);
});

test("scrypt work is bounded without an unbounded queue", async () => {
  const results = await Promise.allSettled(Array.from({ length: 8 }, () => hashPassword("test-password")));
  assert.equal(results.filter((result) => result.status === "fulfilled").length, 4);
  assert.equal(results.filter((result) => result.status === "rejected" && result.reason.status === 503).length, 4);
});

test("login only issues sessions for active accounts with verified hashes", async () => {
  const password = "test-passphrase";
  let user;
  let issued = 0;
  const auth = createAuthenticationService({
    users: { findByUsername: async () => user, recordActivity: async () => !user.revoked },
    serializeUser: () => ({ username: "alice" }),
    issueSession: () => ++issued,
  });
  const login = () => auth.login({ username: "alice", password });
  const hash = await hashPasswordString(password);
  for (user of [null, { password }, { password: "scrypt-v1$broken" }, { password: hash, active: false },
    { password: hash, revoked: true }, { password: await hashPasswordString("other") }]) {
    await assert.rejects(login(), { status: 401 });
  }
  assert.equal(issued, 0);
  user = { password: hash };
  assert.equal((await login()).token, 1);
  user = { credential: await hashPassword(password) };
  assert.equal((await login()).token, 2);
});
