import test from "node:test";
import assert from "node:assert/strict";
import { groupSelection, addToGroup, reorderSettings, equipmentChanges, weaponSlug } from "./settings-draft.js";

const bySlug = new Map([
  ["one", { pool: "limited", rarity: 5, signatureWeapon: { slug: "original", name: "Original", imagePath: "original.webp" } }],
  ["two", { pool: "limited", rarity: 5 }],
  ["standard", { pool: "standard", rarity: 5 }],
  ["event", { pool: "event", rarity: 5 }],
  ["four", { pool: "standard", rarity: 4 }],
]);

test("Settings groups selection, removes 4-stars and appends new characters to the end of their group", () => {
  assert.deepEqual(groupSelection(["standard", "one", "four", "event"], bySlug), ["one", "standard", "event"]);
  assert.deepEqual(addToGroup(["one", "standard", "event"], "two", bySlug), ["one", "two", "standard", "event"]);
  assert.deepEqual(addToGroup(["one"], "four", bySlug), ["one"]);
});

test("dragging changes order only inside a group", () => {
  const selected = ["one", "two", "standard"];
  assert.deepEqual(reorderSettings(selected, "one", "two", bySlug), ["two", "one", "standard"]);
  assert.deepEqual(reorderSettings(selected, "one", "standard", bySlug), selected);
  assert.deepEqual(reorderSettings(selected, "missing", "one", bySlug), selected);
});

test("equipment changes survive removing the character from the selection and can be undone", () => {
  assert.deepEqual(equipmentChanges(bySlug, { one: bySlug.get("one").signatureWeapon }), {});
  assert.deepEqual(equipmentChanges(bySlug, { one: null }), { one: null });
  const edited = { slug: "one-new", name: "New", imagePath: "new.webp" };
  assert.deepEqual(equipmentChanges(bySlug, { one: edited }), { one: edited });
  assert.equal(weaponSlug("Nhân vật — Đồ mới"), "nhan-vat-do-moi");
});
