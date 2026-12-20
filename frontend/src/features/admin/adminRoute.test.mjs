import test from "node:test";
import assert from "node:assert/strict";
import { buildAdminPath, parseAdminRoute } from "./adminRoute.js";

test("roster route round-trips for every supported game", () => {
  for (const game of ["gi", "hsr", "ww", "zzz"]) {
    const url = buildAdminPath({ game });
    assert.equal(url, `/admin/${game}/roster`);
    assert.deepEqual(parseAdminRoute(url), { view: "roster", game });
  }
});

test("removed admin routes are no longer recognized", () => {
  for (const path of [
    "/admin/analytics", "/admin/accounts", "/admin/gi/characters", "/admin/gi/characters/amber",
    "/admin/gi/import", "/admin/gi/assets", "/admin/gi/scores", "/admin/gi/backup",
    "/admin/gi/integrity", "/admin/gi/health", "/admin/gi/settings",
  ]) assert.equal(parseAdminRoute(path).view, "invalid");
  assert.equal(parseAdminRoute("/admin.html?game=gi"), null);
  assert.equal(parseAdminRoute("/setting/gi/display"), null);
});
