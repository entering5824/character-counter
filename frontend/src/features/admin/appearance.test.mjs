import test from "node:test";
import assert from "node:assert/strict";
import { ADMIN_DENSITY, readAdminGame } from "./appearance.js";

test("admin uses fixed density and remembers game without reading retired appearance settings", () => {
  const keys = [];
  const storage = { getItem(key) { keys.push(key); return key === "rebuild:admin-game" ? "hsr" : JSON.stringify({ mode: "neutral", density: "compact" }); } };
  assert.equal(ADMIN_DENSITY, "comfortable");
  assert.equal(readAdminGame(() => storage), "hsr");
  assert.deepEqual(keys, ["rebuild:admin-game"]);
  assert.equal(readAdminGame(() => storage, "?game=zzz"), "zzz");
  assert.equal(readAdminGame(() => { throw new Error("storage blocked"); }), "gi");
  assert.equal(readAdminGame(() => { throw new Error("storage blocked"); }, "?game=ww"), "ww");
});
