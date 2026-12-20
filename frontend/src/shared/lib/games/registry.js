import { canonicalGameId, GAMES, GAME_IDS as enabled } from "../../../../../shared/games/ids.js";
import { GAME_THEMES } from "./ui.js";
export const DEFAULT_GAME_ID = "zzz";
export const GAME_IDS = Object.freeze([DEFAULT_GAME_ID, ...enabled.filter(id => id !== DEFAULT_GAME_ID)]);
const GAME_REGISTRY = Object.freeze(Object.fromEntries(GAME_IDS.map(id => [id, Object.freeze({
  id, label: GAMES[id].label, preset: GAMES[id].preset,
  equipmentLabel: GAME_THEMES[id].weaponTerm,
  defaultSelected: Object.freeze([]),
  obsCharacterRanks: Object.freeze(GAMES[id].ranks ?? {}),
})])));

export function isGameId(value) {
  return typeof value === "string" && Boolean(canonicalGameId(value));
}

export function normalizeGameId(value) {
  return canonicalGameId(value) || DEFAULT_GAME_ID;
}

export function getGameConfig(gameId = DEFAULT_GAME_ID) {
  return GAME_REGISTRY[normalizeGameId(gameId)];
}
