export const GAME_IDS = Object.freeze(["zzz", "gi", "hsr", "ww"]);
export const DEFAULT_GAME_ID = "zzz";

export const GAME_REGISTRY = Object.freeze({
  zzz: Object.freeze({
    id: "zzz",
    label: "Zenless Zone Zero",
    equipmentLabel: "W-Engine",
    defaultSelected: Object.freeze(["Grace", "Koleda", "Lycaon", "Nekomata", "Rina", "Soldier 11"]),
    obsCharacterRanks: Object.freeze({ Piper: "A", Lucia: "A" }),
  }),
  gi: Object.freeze({
    id: "gi",
    label: "Genshin Impact",
    equipmentLabel: "Vũ Khí",
    defaultSelected: Object.freeze([]),
    obsCharacterRanks: Object.freeze({}),
  }),
  hsr: Object.freeze({
    id: "hsr",
    label: "Honkai: Star Rail",
    equipmentLabel: "Light Cone",
    defaultSelected: Object.freeze([]),
    obsCharacterRanks: Object.freeze({}),
  }),
  ww: Object.freeze({
    id: "ww",
    label: "Wuthering Waves",
    equipmentLabel: "Vũ Khí",
    defaultSelected: Object.freeze([]),
    obsCharacterRanks: Object.freeze({}),
  }),
});

export function isGameId(value) {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(GAME_REGISTRY, value);
}

export function normalizeGameId(value) {
  return isGameId(value) ? value : DEFAULT_GAME_ID;
}

export function getGameConfig(gameId = DEFAULT_GAME_ID) {
  return GAME_REGISTRY[normalizeGameId(gameId)];
}
