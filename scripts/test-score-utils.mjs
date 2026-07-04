import assert from "node:assert/strict";
import { createGameCatalog } from "../src/lib/constants.js";
import {
  applyScoreDelta,
  computeDerivedGlobal,
  normalizeScores,
  normalizeSelected,
} from "../src/lib/scoreUtils.js";

const zzz = createGameCatalog("zzz");
assert.equal(zzz.availableCharacters.length, 55);
assert.equal(zzz.equipmentFiles.length, 40);
assert.match(zzz.availableCharacters[0].image, /^https:\/\/raw\.githubusercontent\.com\/entering5824\/VeriAsStat\/main\//);
assert.equal(zzz.availableCharacters.filter((character) => character.name === "Banyue").length, 1);

for (const gameId of ["zzz", "gi", "hsr", "ww"]) {
  const names = createGameCatalog(gameId).availableCharacters.map((character) => character.name);
  assert.equal(new Set(names).size, names.length, `${gameId} catalog contains duplicate character IDs`);
}

const migrated = normalizeScores("zzz", {
  Grace: 2,
  Unknown: 99,
  "we:Test Engine": 3,
  "eq:Test Engine": 4,
  standardHistory: ["Grace", "Unknown"],
  limitedHistory: ["we:Test Engine", "Unknown"],
});
assert.equal(migrated.Grace, 2);
assert.equal(migrated.Unknown, undefined);
assert.equal(migrated["we:Test Engine"], undefined);
assert.equal(migrated["eq:Test Engine"], 7);
assert.deepEqual(migrated.standardHistory, ["Grace"]);
assert.deepEqual(migrated.limitedHistory, ["eq:Test Engine"]);

assert.deepEqual(normalizeSelected("zzz", ["Grace", "Grace", "Unknown"]), ["Grace"]);
assert.deepEqual(normalizeSelected("gi", ["Grace"]), []);

const incremented = applyScoreDelta("zzz", migrated, "eq:Test Engine", 1);
assert.equal(incremented["eq:Test Engine"], 8);
assert.equal(incremented.limitedHistory.at(-1), "eq:Test Engine");
assert.notEqual(incremented.limitedHistory, migrated.limitedHistory);

const derived = computeDerivedGlobal("zzz", {
  Grace: 2,
  Alice: 3,
  "eq:Test Engine": 4,
});
assert.deepEqual(derived, { win: 7, lose: 2 });

console.log("[test-score-utils] all assertions passed");
