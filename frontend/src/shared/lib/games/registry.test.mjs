import test from "node:test";
import assert from "node:assert/strict";
import { definitions, buildRegistry, canonicalGameId, GAMES } from "../../../../../shared/games/ids.js";
import { GAME_IDS, getGameConfig } from "./registry.js";
import { GAME_THEMES } from "./ui.js";

test("the shared registry drives every enabled game and ignores disabled templates", () => {
  assert.deepEqual(new Set(GAME_IDS), new Set(Object.keys(GAMES)));
  for (const id of GAME_IDS) {
    for (const alias of GAMES[id].aliases) assert.equal(canonicalGameId(alias.toUpperCase()), id);
    assert.equal(getGameConfig(id).label, GAMES[id].label);
    assert.ok(GAME_THEMES[id].accent);
  }
  const sample = definitions.find(row => row.id === "demo");
  const registry = buildRegistry(definitions.map(row => row === sample ? { ...row, enabled: true } : row));
  assert.equal(registry.demo.theme.short, "DM");
  assert.throws(() => buildRegistry([...definitions, { ...sample, enabled: true, aliases: ["gi"] }]), /duplicate/);
});
