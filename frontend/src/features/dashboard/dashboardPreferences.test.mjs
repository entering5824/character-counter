import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeDashboardPreferences,
  mergeDashboardPreferences,
  toggleStandardSectionPreference,
} from "./dashboardPreferences.js";

test("older preferences show Standard and the discovery hint by default", () => {
  const defaults = normalizeDashboardPreferences({});
  assert.equal(defaults.collapsedSections.includes("standard"), false);
  assert.equal(defaults.standardCollapseHintSeen, false);
});

test("collapse and expand Standard preserve other preferences and dismiss the hint", () => {
  const original = normalizeDashboardPreferences({ collapsedSections: ["main"], density: "compact", hiddenCounters: ["win"], counterFeedbackSound: true });
  const collapsed = toggleStandardSectionPreference(original);
  assert.deepEqual(collapsed.collapsedSections, ["main", "standard"]);
  assert.equal(collapsed.standardCollapseHintSeen, true);
  assert.deepEqual(original.collapsedSections, ["main"]);
  const restored = toggleStandardSectionPreference(normalizeDashboardPreferences(JSON.parse(JSON.stringify(collapsed))));
  assert.deepEqual(restored, { ...original, standardCollapseHintSeen: true });
  assert.equal(mergeDashboardPreferences(restored, { theme: "light" }).standardCollapseHintSeen, true);
});

test("invalid saved hint values are normalized", () => {
  assert.equal(normalizeDashboardPreferences({ standardCollapseHintSeen: "true" }).standardCollapseHintSeen, false);
});

test("saved X3 toggle is discarded and the other counter preferences are preserved", () => {
  const preferences = normalizeDashboardPreferences({ showX3: true, hiddenCounters: ["win", "noBa", "lose", "noDoi"] });
  assert.equal(Object.hasOwn(preferences, "showX3"), false);
  assert.deepEqual(preferences.hiddenCounters, ["win", "lose", "noDoi"]);
});
