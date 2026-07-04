import fs from "node:fs";
import path from "node:path";
import { GAME_IDS } from "../src/lib/games/registry.js";

const assetsPath = "src/lib/assets.generated.json";
const settingsPath = "src/setting.json";

function getNameFromFile(filename) {
  const lastDot = filename.lastIndexOf(".");
  return lastDot >= 0 ? filename.slice(0, lastDot) : filename;
}

function hashStringToInt(s) {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) {
    h = (h * 31 + s.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

const assets = JSON.parse(fs.readFileSync(assetsPath, "utf8"));
const games = {};

for (const gameId of GAME_IDS) {
  const gameAssets = assets[gameId] ?? {};
  const pool = (gameAssets.equipmentFiles ?? []).map(getNameFromFile);
  const characters = (gameAssets.iconFiles ?? []).map(getNameFromFile);
  const characterEquipment = {};

  if (pool.length > 0) {
    for (const charName of characters) {
      const h = hashStringToInt(charName);
      const idx = h % pool.length;
      characterEquipment[charName] = pool[idx];
    }
  }

  games[gameId] = { characterEquipment };
  console.log(`[init-settings] ${gameId}: generated ${Object.keys(characterEquipment).length} mappings.`);
}

fs.writeFileSync(settingsPath, JSON.stringify({ games }, null, 2), "utf8");
console.log(`[init-settings] Wrote ${path.resolve(settingsPath)}.`);
