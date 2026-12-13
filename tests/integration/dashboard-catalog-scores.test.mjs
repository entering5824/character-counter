import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";
import { normalizeDashboardPreferences } from "../../frontend/src/features/dashboard/dashboardPreferences.js";
import { normalizeSelected, applyScoreDelta } from "../../frontend/src/shared/lib/scoreUtils.js";
import { setRuntimeCharacterCatalog } from "../../frontend/src/shared/lib/games/catalog.js";

test("an explicitly empty roster stays empty and a cached catalog cannot discard a newly selected slug", () => {
  setRuntimeCharacterCatalog("ww", { standard: [{ name: "One", slug: "one" }] });
  assert.deepEqual(normalizeSelected("ww", []), []);
  assert.deepEqual(normalizeSelected("ww", ["two", "One", "two"]), ["two", "one"]);
});

test("history records only actual score changes at the bounds", () => {
  const start = { "eq:fixture": 99998, limitedHistory: [] };
  const capped = applyScoreDelta("gi", start, "eq:fixture", 5);
  assert.equal(capped["eq:fixture"], 99999);
  assert.deepEqual(capped.limitedHistory, ["eq:fixture"]);
  assert.equal(applyScoreDelta("gi", capped, "eq:fixture", 1), capped);
  const zero = { "eq:fixture": 0, limitedHistory: [] };
  assert.equal(applyScoreDelta("gi", zero, "eq:fixture", -5), zero);
});

test("duplicate saved shortcuts never assign a single keystroke to multiple counters", () => {
  const { keyboardShortcuts } = normalizeDashboardPreferences({ keyboardShortcuts: { win: "w", lose: "W" } });
  assert.equal(new Set(Object.values(keyboardShortcuts)).size, 4);
  assert.equal(normalizeDashboardPreferences({ keyboardShortcuts: { win: "t" } }).keyboardShortcuts.win, "t");
});

test("scores and history survive a catalog arriving after the score snapshot", async () => {
  const server = await createServer({ configFile: "frontend/vite.config.js", server: { middlewareMode: true, hmr: false } });
  try {
    const { normalizeScores } = await server.ssrLoadModule("/src/shared/lib/scoreUtils.js");
    const { setRuntimeCharacterCatalog } = await server.ssrLoadModule("/src/shared/lib/games/catalog.js");
    const { rebaseScoresWithPendingMutations } = await server.ssrLoadModule("/src/features/dashboard/counterMutationQueue.js");
    const beforeCatalog = normalizeScores("gi", {
      win: 2, "fixture-hero": 7, "fixture-standard": 3, "eq:fixture-weapon": 4,
      limitedHistory: ["fixture-hero", "eq:fixture-weapon"], standardHistory: ["fixture-standard"],
    });
    assert.equal(beforeCatalog["fixture-hero"], 7);
    assert.equal(beforeCatalog["fixture-standard"], 3);
    assert.deepEqual(beforeCatalog.limitedHistory, ["fixture-hero", "eq:fixture-weapon"]);
    assert.deepEqual(beforeCatalog.standardHistory, ["fixture-standard"]);
    const pending = rebaseScoresWithPendingMutations("gi", beforeCatalog, [{ key: "fixture-hero", delta: 1 }]);
    setRuntimeCharacterCatalog("gi", {
      limited: [{ name: "Fixture Hero", slug: "fixture-hero" }],
      standard: [{ name: "Fixture Standard", slug: "fixture-standard" }],
    });
    const afterCatalog = normalizeScores("gi", pending);
    assert.equal(afterCatalog["fixture-hero"], 8);
    assert.equal(afterCatalog["fixture-standard"], 3);
    assert.equal(afterCatalog["eq:fixture-weapon"], 4);
    assert.deepEqual(afterCatalog.standardHistory, ["fixture-standard"]);
    assert.deepEqual(afterCatalog.limitedHistory, ["fixture-hero", "eq:fixture-weapon"]);
  } finally {
    await server.close();
  }
});
