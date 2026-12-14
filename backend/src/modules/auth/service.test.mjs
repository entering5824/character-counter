import test from "node:test";
import assert from "node:assert/strict";
import { createAuthenticationService } from "./service.mjs";
import { hashPassword, isPasswordHashString, verifyPassword } from "./passwords.mjs";
import { createUsersRepository } from "./users-repository.mjs";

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

test("legacy login can be disabled after migration", async () => {
  const auth = createAuthenticationService({ users: { findByUsername: async () => ({ username: "alice", password: "legacy", active: true }) }, allowLegacy: false, serializeUser: (user) => user, issueSession: () => "must-not-issue" });
  await assert.rejects(auth.login({ username: "alice", password: "legacy" }), { status: 401 });
});

test("legacy login stores a versioned scrypt string in the existing password field", async () => {
  let record = { username: "alice", password: "legacy", active: true, sessionVersion: 2 };
  const auth = createAuthenticationService({
    users: {
      findByUsername: async () => ({ ...record }),
      upgradeLegacyCredential: async ({ expectedPassword, hashedPassword }) => {
        if (record.password !== expectedPassword) return null;
        record = { ...record, password: hashedPassword };
        return { ...record };
      },
    },
    serializeUser: (user) => ({ username: user.username }),
    issueSession: (user) => `session:${user.username}:${user.sessionVersion}`,
  });
  await assert.rejects(auth.login({ username: "alice", password: "wrong" }), { status: 401 });
  assert.deepEqual(await auth.login({ username: " alice ", password: "legacy" }), { user: { username: "alice" }, token: "session:alice:2" });
  assert.equal(isPasswordHashString(record.password), true);
  assert.equal("credential" in record, false);
  assert.equal((await auth.login({ username: "alice", password: "legacy" })).token, "session:alice:2");
});

test("a concurrent legacy password change prevents session issuance", async () => {
  let issued = false;
  const auth = createAuthenticationService({
    users: { findByUsername: async () => ({ username: "alice", password: "old" }), upgradeLegacyCredential: async () => null },
    serializeUser: (user) => user,
    issueSession: () => { issued = true; },
  });
  await assert.rejects(auth.login({ username: "alice", password: "old" }), { status: 401 });
  assert.equal(issued, false);
});

test("MongoDB document validation rejecting credential migration does not lock out a valid legacy user", async () => {
  const record = { username: "alice", password: "legacy", active: true, sessionVersion: 4 };
  let reads = 0;
  let issued = false;
  const auth = createAuthenticationService({
    users: {
      findByUsername: async () => { reads += 1; return { ...record }; },
      upgradeLegacyCredential: async () => { throw Object.assign(new Error("document failed validation"), { code: 121 }); },
    },
    serializeUser: (user) => ({ username: user.username }),
    issueSession: (user) => { issued = true; return `session:${user.username}:${user.sessionVersion}`; },
  });
  assert.deepEqual(await auth.login({ username: "alice", password: "legacy" }), { user: { username: "alice" }, token: "session:alice:4" });
  assert.equal(reads, 2);
  assert.equal(issued, true);
  assert.equal(record.password, "legacy");
});

test("validator fallback still rejects a password changed before the fresh read", async () => {
  let reads = 0;
  const auth = createAuthenticationService({
    users: {
      findByUsername: async () => { reads += 1; return { username: "alice", password: reads === 1 ? "old" : "new", active: true }; },
      upgradeLegacyCredential: async () => { throw Object.assign(new Error("document failed validation"), { code: 121 }); },
    },
    serializeUser: (user) => user,
    issueSession: () => { throw new Error("session must not be issued"); },
  });
  await assert.rejects(auth.login({ username: "alice", password: "old" }), { status: 401 });
});

test("the Mongo adapter refuses a stale password during legacy migration", async () => {
  let record = { username: "alice", password: "old", active: true };
  const collection = {
    async findOne() { return { ...record }; },
    async findOneAndUpdate(filter, update) {
      if (record.username !== filter.username || record.password !== filter.password || record.credential || record.active === false) return null;
      record = { ...record, ...update.$set };
      if (update.$unset?.credential) delete record.credential;
      return { ...record };
    },
  };
  const users = createUsersRepository(collection);
  const stale = await users.findByUsername("alice");
  record.password = "new";
  assert.equal(await users.upgradeLegacyCredential({ username: "alice", expectedPassword: stale.password, hashedPassword: "scrypt-v1$hash" }), null);
  assert.equal(record.password, "new");
  assert.equal(record.credential, undefined);
});

test("versioned scrypt strings authenticate without adding fields to the user document", async () => {
  const encodedPassword = (await import("./passwords.mjs")).isPasswordHashString;
  let record = { username: "alice", password: "legacy", active: true, sessionVersion: 0 };
  const users = {
    findByUsername: async () => ({ ...record }),
    upgradeLegacyCredential: async ({ expectedPassword, hashedPassword }) => {
      if (record.password !== expectedPassword) return null;
      record = { ...record, password: hashedPassword };
      return { ...record };
    },
  };
  const auth = createAuthenticationService({ users, serializeUser: ({ username }) => ({ username }), issueSession: () => "token" });
  await auth.login({ username: "alice", password: "legacy" });
  assert.equal(encodedPassword(record.password), true);
  assert.deepEqual(Object.keys(record).sort(), ["active", "password", "sessionVersion", "username"]);
});
