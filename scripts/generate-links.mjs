import fs from "node:fs";
import { GAME_IDS } from "../src/lib/games/registry.js";

const mappingPath = "character_equipment_links.json";
const rows = JSON.parse(fs.readFileSync(mappingPath, "utf8"));
const allowedGames = new Set(GAME_IDS);
const allowedStatuses = new Set(["mapped", "unknown"]);
const seen = new Set();
const errors = [];

if (!Array.isArray(rows)) throw new Error(`${mappingPath} must contain a JSON array.`);

for (const [index, row] of rows.entries()) {
  const location = `${mappingPath}[${index}]`;
  if (!allowedGames.has(row?.game)) errors.push(`${location}: invalid game`);
  if (typeof row?.character !== "string" || !row.character.trim()) errors.push(`${location}: character is required`);
  if (typeof row?.equipment !== "string") errors.push(`${location}: equipment must be a string`);
  if (!allowedStatuses.has(row?.mappingStatus)) errors.push(`${location}: invalid mappingStatus`);
  if (row?.mappingStatus === "mapped" && !row.equipment) errors.push(`${location}: mapped rows require equipment`);
  if (row?.mappingStatus === "unknown" && row.equipment) errors.push(`${location}: unknown rows must use empty equipment`);

  const key = `${row?.game}\0${row?.character}`;
  if (seen.has(key)) errors.push(`${location}: duplicate game + character`);
  seen.add(key);
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else {
  const summary = Object.fromEntries(GAME_IDS.map((game) => {
    const gameRows = rows.filter((row) => row.game === game);
    return [game, {
      rows: gameRows.length,
      mapped: gameRows.filter((row) => row.mappingStatus === "mapped").length,
      unknown: gameRows.filter((row) => row.mappingStatus === "unknown").length,
    }];
  }));
  console.log(`[generate-links] validated ${rows.length} MongoDB import rows.`);
  console.log(JSON.stringify(summary, null, 2));
}
