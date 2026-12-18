import test from "node:test";
import assert from "node:assert/strict";
import { buildAdminPath, parseAdminRoute } from "./adminRoute.js";

test("roster route round-trips for every supported game", () => {
  for (const game of ["gi", "hsr", "ww", "zzz"]) {
    const url = buildAdminPath({ view: "roster", game });
    assert.equal(url, `/admin/${game}/roster`);
    assert.deepEqual(parseAdminRoute(url, "", "zzz"), { view: "roster", game, characterId: "", section: "" });
  }
});

test("removed admin routes are no longer recognized", () => {
  for (const path of [
    "/admin/analytics", "/admin/accounts", "/admin/gi/characters", "/admin/gi/characters/amber",
    "/admin/gi/import", "/admin/gi/assets", "/admin/gi/scores", "/admin/gi/backup",
    "/admin/gi/integrity", "/admin/gi/health", "/admin/gi/settings",
  ]) assert.equal(parseAdminRoute(path, "", "zzz").view, "invalid");
  assert.equal(parseAdminRoute("/admin.html?game=gi", "", "zzz"), null);
  assert.equal(parseAdminRoute("/setting/gi/display", "", "zzz"), null);
});
