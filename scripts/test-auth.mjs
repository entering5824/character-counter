import assert from "node:assert/strict";
import {
  createSessionToken,
  hashPassword,
  isPasswordHash,
  verifyPassword,
  verifySessionToken,
} from "../server/auth.mjs";

const passwordHash = hashPassword("correct horse battery staple");
assert.equal(isPasswordHash(passwordHash), true);
assert.equal(verifyPassword("correct horse battery staple", passwordHash), true);
assert.equal(verifyPassword("wrong", passwordHash), false);

const token = createSessionToken({ username: "alice" });
assert.deepEqual(verifySessionToken(token), { username: "alice" });

const tamperedToken = `${token.split(".")[0]}.tampered`;
assert.equal(verifySessionToken(tamperedToken), null);
assert.equal(verifySessionToken("not-a-token"), null);

console.log("[test-auth] all assertions passed");
