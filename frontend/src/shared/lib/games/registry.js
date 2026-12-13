import { canonicalGameId } from '../../../../../shared/games/ids.js';
import { GAME_THEMES } from './ui.js';
export const GAME_IDS = Object.freeze(["zzz", "gi", "hsr", "ww"]);
export const DEFAULT_GAME_ID = "zzz";

export const GAME_REGISTRY = Object.freeze({
  zzz: Object.freeze({
    id: "zzz",
    label: "Zenless Zone Zero",
    equipmentLabel: GAME_THEMES.zzz.weaponTerm,
    defaultSelected: Object.freeze([]),
    obsCharacterRanks: Object.freeze({ Piper: "A", Lucia: "A" }),
  }),
  gi: Object.freeze({
    id: "gi",
    label: "Genshin Impact",
    equipmentLabel: GAME_THEMES.gi.weaponTerm,
    defaultSelected: Object.freeze([]),
    obsCharacterRanks: Object.freeze({}),
  }),
  hsr: Object.freeze({
    id: "hsr",
    label: "Honkai: Star Rail",
    equipmentLabel: GAME_THEMES.hsr.weaponTerm,
    defaultSelected: Object.freeze([]),
    obsCharacterRanks: Object.freeze({}),
  }),
  ww: Object.freeze({
    id: "ww",
    label: "Wuthering Waves",
    equipmentLabel: GAME_THEMES.ww.weaponTerm,
    defaultSelected: Object.freeze([]),
    obsCharacterRanks: Object.freeze({}),
  }),
});

export function isGameId(value) {
  return typeof value === "string" && Boolean(canonicalGameId(value));
}

export function normalizeGameId(value) {
  return canonicalGameId(value) || DEFAULT_GAME_ID;
}

export function getGameConfig(gameId = DEFAULT_GAME_ID) {
  return GAME_REGISTRY[normalizeGameId(gameId)];
}
