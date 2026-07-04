import assert from "node:assert/strict";
import { getScopeFromRequest, sanitizeGame } from "../server/game-scope.mjs";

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

console.log("[test-game-scope] all assertions passed");
