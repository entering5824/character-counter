import assert from "node:assert/strict";
import { getScopeFromRequest, resolveReadScope, sanitizeGame } from "../server/game-scope.mjs";
import { buildObsPath, readObsScope } from "../src/lib/obsUrl.js";

assert.equal(sanitizeGame("hsr"), "hsr");
assert.equal(sanitizeGame(" WW "), "ww");
assert.equal(sanitizeGame("invalid"), "zzz");
assert.equal(sanitizeGame(undefined), "zzz");

assert.deepEqual(getScopeFromRequest({ headers: {} }), {
  owner: "anonymous",
  game: "zzz",
});
assert.deepEqual(getScopeFromRequest({
  headers: { "x-owner": " alice ", "x-game": "gi" },
}), {
  owner: "alice",
  game: "gi",
});
assert.deepEqual(resolveReadScope({ owner: "alice", game: "zzz" }, null), {
  owner: "alice",
  game: "zzz",
});
assert.deepEqual(resolveReadScope({ owner: "public-owner", game: "gi" }, { username: "alice" }), {
  owner: "alice",
  game: "gi",
});

const obsPath = buildObsPath("zzz", { owner: "alice" });
assert.equal(obsPath, "/obs/zzz?mode=wide&scale=1&stats=1&engines=1&owner=alice");
assert.deepEqual(readObsScope("?owner=alice"), { owner: "alice" });
assert.equal(readObsScope("?mode=wide"), null);
assert.equal(obsPath.includes("pool"), false);

console.log("[test-game-scope] all assertions passed");
