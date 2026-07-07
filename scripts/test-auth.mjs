import assert from "node:assert/strict";
import {
  createSessionToken,
  verifySessionToken,
} from "../server/auth.mjs";

const token = createSessionToken({ username: "alice" });
assert.deepEqual(verifySessionToken(token), { username: "alice" });

const tamperedToken = `${token.split(".")[0]}.tampered`;
assert.equal(verifySessionToken(tamperedToken), null);
assert.equal(verifySessionToken("not-a-token"), null);

console.log("[test-auth] all assertions passed");
