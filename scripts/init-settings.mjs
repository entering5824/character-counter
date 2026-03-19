import fs from "node:fs";
import path from "node:path";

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
const pool = assets.wEngineFiles.map(getNameFromFile);
const characters = assets.iconFiles.map(getNameFromFile);

const characterWEngines = {};
for (const charName of characters) {
  const h = hashStringToInt(charName);
  const idx = h % pool.length;
  characterWEngines[charName] = pool[idx];
}

const output = {
  characterWEngines
};

fs.writeFileSync(settingsPath, JSON.stringify(output, null, 2), "utf8");
console.log(`Generated ${settingsPath} with ${characters.length} mappings.`);
