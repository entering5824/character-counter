import test from "node:test";
import assert from "node:assert/strict";
import { passwordGuard } from "./password-guard.mjs";
import { createAccountsRepository } from "../management/accounts.mjs";
import { serializeUser } from "./sessions.mjs";

test("recovery rejects excess pair/IP attempts before charging shared capacity", async () => {
  const counts = new Map();
  const guard = passwordGuard({ async charge(scope, key, limit, windowMs) {
    assert.equal(windowMs, 900000);
    assert.ok(scope.startsWith("recovery-"));
    const id = scope + ":" + key;
    const count = (counts.get(id) || 0) + 1;
    counts.set(id, count);
    return { allowed: count <= limit, retryAfter: 12 };
  } }, true);
  const attempt = (ip, username) => guard({ ip, body: { username, password: "test" } }, {
    set(name, value) { assert.equal(name, "Retry-After"); assert.equal(value, "12"); return this; },
    status(status) { return { json: () => status }; },
  }, () => 200);
  for (let i = 0; i < 5; i++) assert.equal(await attempt("192.0.2.1", "alice"), 200);
  assert.equal(await attempt("192.0.2.1", " ALICE "), 429);
  assert.equal(counts.get("recovery-global:global"), 5);
  assert.equal(await attempt("192.0.2.2", "alice"), 200);
  for (let i = 0; i < 34; i++) assert.equal(await attempt("192.0.2.1", "name" + i), 200);
  assert.equal(await attempt("192.0.2.1", "other"), 429);
  assert.equal(counts.get("recovery-global:global"), 40);
});

test("admin reset removes recovery hash and user responses exclude secrets", async () => {
  const secrets = { password: 0, credential: 0, recoveryHash: 0 };
  const repository = createAccountsRepository({ collection: () => ({
    find(_, options) {
      assert.deepEqual(options.projection, secrets);
      return { sort: () => ({ toArray: () => [] }) };
    },
    findOneAndUpdate(_, changes, options) {
      assert.deepEqual(options.projection, secrets);
      if (changes.$set.password) {
        assert.equal(changes.$unset.recoveryHash, "");
        assert.equal(changes.$inc.sessionVersion, 1);
      }
    },
  }) });
  await repository.list();
  await repository.update("alice", { active: true });
  await repository.resetPassword("alice", "new-hash");
  const dto = serializeUser({ username: "alice", ...secrets });
  for (const key of Object.keys(secrets)) assert.equal(key in dto, false);
});
