import fs from "node:fs";
import path from "node:path";

const assetsPath = "src/lib/assets.generated.json";
const outputPath = "links.json";

function getNameFromFile(filename) {
  const lastDot = filename.lastIndexOf(".");
  return lastDot >= 0 ? filename.slice(0, lastDot) : filename;
}

// Same deterministic hash used by scripts/init-settings.mjs so that the
// generated link documents match any historical character→w-engine mapping
// previously seeded into the `main` collection.
function hashStringToInt(s) {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) {
    h = (h * 31 + s.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

const assets = JSON.parse(fs.readFileSync(assetsPath, "utf8"));
const characters = (assets.iconFiles ?? []).map(getNameFromFile);
const pool = (assets.wEngineFiles ?? []).map(getNameFromFile);

if (pool.length === 0) {
  console.error("[generate-links] No W-Engine files found in assets; aborting.");
  process.exit(1);
}

const links = characters.map((character) => ({
  character,
  wEngine: pool[hashStringToInt(character) % pool.length],
}));

fs.writeFileSync(outputPath, JSON.stringify(links, null, 2), "utf8");
console.log(`[generate-links] Wrote ${links.length} entries -> ${path.resolve(outputPath)}`);
