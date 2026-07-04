import assert from "node:assert/strict";
import { getScopeFromRequest, sanitizeGame } from "../server/game-scope.mjs";
import { buildObsPath, readObsScope } from "../src/lib/obsUrl.js";

assert.equal(sanitizeGame("hsr"), "hsr");
assert.equal(sanitizeGame(" WW "), "ww");
assert.equal(sanitizeGame("invalid"), "zzz");
assert.equal(sanitizeGame(undefined), "zzz");

assert.deepEqual(getScopeFromRequest({ headers: {} }), {
  owner: "anonymous",
  poolId: "default",
  game: "zzz",
});
assert.deepEqual(getScopeFromRequest({
  headers: { "x-owner": " alice ", "x-pool-id": " pulls ", "x-game": "gi" },
}), {
  owner: "alice",
  poolId: "pulls",
  game: "gi",
});

const obsPath = buildObsPath("zzz", { owner: "alice", poolId: "pulls" });
assert.equal(obsPath, "/obs/zzz?mode=wide&scale=1&stats=1&engines=1&owner=alice&pool=pulls");
assert.deepEqual(readObsScope("?owner=alice&pool=pulls"), { owner: "alice", poolId: "pulls" });
assert.deepEqual(readObsScope("?owner=alice"), { owner: "alice", poolId: "default" });
assert.equal(readObsScope("?mode=wide"), null);

console.log("[test-game-scope] all assertions passed");
