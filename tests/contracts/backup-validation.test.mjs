import test from "node:test";
import assert from "node:assert/strict";
import { requireAvailableObjects, requireCollections } from "../../scripts/backup/lib/backup-validation.mjs";

test("backup requires every collection and every referenced object", () => {
  const required = ["users", "characters", "scores"];
  assert.doesNotThrow(() => requireCollections(required, required));
  assert.throws(() => requireCollections(["users", "characters"], required), /scores/);
  assert.doesNotThrow(() => requireAvailableObjects([{ file: "objects/a" }]));
  assert.throws(() => requireAvailableObjects([{ error: "unavailable" }]), /incomplete/);
});
