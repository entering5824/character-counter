import test from "node:test";
import assert from "node:assert/strict";
import { buildAdminPath, parseAdminRoute } from "./admin-route.js";

test("game admin routes round-trip for every supported game and workspace", () => {
  for (const game of ["gi", "hsr", "ww", "zzz"]) {
    for (const [view, path] of [["catalog", "characters"], ["roster", "roster"], ["import", "import"], ["assets","assets"], ["scores","scores"], ["backup","backup"], ["integrity","integrity"], ["health","health"], ["settings", "settings"]]) {
      const url = buildAdminPath({ view, game });
      assert.equal(url, `/admin/${game}/${path}`);
      assert.deepEqual(parseAdminRoute(url, "", "zzz"), { view, game, characterId: "", section: "" });
    }
  }
});

test("character editor paths retain their id and shared admin routes stay game-independent", () => {
  assert.deepEqual(parseAdminRoute("/admin/hsr/characters/silver%20wolf", "", "zzz"), {
    view: "catalog", game: "hsr", characterId: "silver wolf", section: "",
  });
  assert.equal(buildAdminPath({ view: "management", section: "accounts", game: "gi" }), "/admin/accounts");
  assert.deepEqual(parseAdminRoute("/admin/accounts", "", "ww"), {
    view: "management", game: "ww", characterId: "", section: "accounts",
  });
  assert.deepEqual(parseAdminRoute("/admin/analytics", "?section=operations", "zzz"), {
    view: "management", game: "zzz", characterId: "", section: "operations",
  });
  assert.equal(buildAdminPath({ view: "settings", game: "ww", section: "appearance" }), "/admin/ww/settings?section=appearance");
  assert.deepEqual(parseAdminRoute("/admin/ww/settings", "?section=appearance", "zzz"), {
    view: "settings", game: "ww", characterId: "", section: "appearance",
  });
});

test("old admin paths are not treated as aliases", () => {
  assert.equal(parseAdminRoute("/admin.html?game=gi", "", "zzz"), null);
  assert.equal(parseAdminRoute("/setting/gi/display", "", "zzz"), null);
  assert.equal(parseAdminRoute("/admin/characters/gi/catalog", "", "zzz").view, "invalid");
});
