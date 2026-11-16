import test from "node:test";
import assert from "node:assert/strict";
import { groupOf, reorderGroup } from "./roster-order.js";

test("reordering one roster group preserves the slots and identities of other groups", () => {
  const bySlug = new Map([["a", { pool: "limited" }], ["b", { pool: "standard" }], ["c", { pool: "limited" }], ["d", { pool: "event" }]]);
  const original = ["a", "b", "c", "d", "missing"];
  assert.deepEqual(reorderGroup(original, bySlug, "limited", "c", "a"), ["c", "b", "a", "d", "missing"]);
  assert.deepEqual(original, ["a", "b", "c", "d", "missing"]);
  assert.equal(groupOf(bySlug.get("missing")), "other");
  assert.deepEqual(reorderGroup(original, bySlug, "limited", "a", "b"), original);
});

test("hidden four-star roster entries retain their slots during sorting", () => {
  const bySlug = new Map([["a", { pool: "limited", rarity: 5 }], ["four", { pool: "limited", rarity: 4 }], ["b", { pool: "limited", rarity: 5 }]]);
  assert.deepEqual(reorderGroup(["a", "four", "b"], bySlug, "limited", "b", "a"), ["b", "four", "a"]);
});
