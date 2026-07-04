import ASSET_MANIFEST from "./assets.generated.json" with { type: "json" };
import { DEFAULT_GAME_ID, getGameConfig, normalizeGameId } from "./games/registry.js";

export const STORAGE_SELECTED = "selectedCharacters";
export const STORAGE_SCORES = "scores";
export const STORAGE_UNIQUE_EQUIPMENT = "uniqueEquipment";
export const LEGACY_STORAGE_UNIQUE_EQUIPMENT = "uniqueWEngines";

export const SPECIAL_ITEMS = [
  { key: "win", label: "WIN" },
  { key: "lose", label: "LOSE" },
  { key: "noDoi", label: "NỔ ĐÔI" },
  { key: "noBa", label: "NỔ BA" },
];

const equipmentMappingsByGame = new Map();
const catalogCache = new Map();
const assetGames = ASSET_MANIFEST.games ?? {};
const assetRepository = ASSET_MANIFEST.repository ?? "entering5824/VeriAsStat";
const assetRef = ASSET_MANIFEST.ref ?? "main";
const assetBaseUrl = `https://raw.githubusercontent.com/${assetRepository}/${assetRef}`;

function getRemoteAssetUrl(basePath, filename) {
  if (!basePath || !filename) return null;
  const encodedPath = `${basePath}/${filename}`
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
  return `${assetBaseUrl}/${encodedPath}`;
}

export function getNameFromFile(filename) {
  const lastDot = filename.lastIndexOf(".");
  return lastDot >= 0 ? filename.slice(0, lastDot) : filename;
}

function getEquipmentLabelFromFile(filename) {
  return getNameFromFile(filename)
    .replace(/[_-]+/g, " ")
    .replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

function normalizeEquipmentLookup(value) {
  return String(value ?? "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

export function createGameCatalog(gameId = DEFAULT_GAME_ID) {
  const normalizedGameId = normalizeGameId(gameId);
  const cached = catalogCache.get(normalizedGameId);
  if (cached) return cached;

  const config = getGameConfig(normalizedGameId);
  const gameAssets = assetGames[normalizedGameId] ?? {};
  const iconFiles = gameAssets.iconFiles ?? [];
  const equipmentFiles = gameAssets.equipmentFiles ?? [];
  const availableCharacters = iconFiles.map((file) => ({
    name: getNameFromFile(file),
    image: getRemoteAssetUrl(gameAssets.iconBasePath, file),
  }));
  const equipment = [
    { id: "", label: "—", image: null },
    ...equipmentFiles.map((file) => ({
      id: getNameFromFile(file),
      label: getEquipmentLabelFromFile(file),
      image: getRemoteAssetUrl(gameAssets.equipmentBasePath, file),
    })),
  ];
  const catalog = Object.freeze({
    gameId: normalizedGameId,
    config,
    iconFiles,
    equipmentFiles,
    availableCharacters,
    defaultSelected: config.defaultSelected,
    equipment,
  });
  catalogCache.set(normalizedGameId, catalog);
  return catalog;
}

export function getAvailableCharacters(gameId = DEFAULT_GAME_ID) {
  return createGameCatalog(gameId).availableCharacters;
}

export function getEquipment(gameId = DEFAULT_GAME_ID) {
  return createGameCatalog(gameId).equipment;
}

export function setCharacterEquipmentMapping(gameId, mapping) {
  const normalizedGameId = normalizeGameId(gameId);
  equipmentMappingsByGame.set(
    normalizedGameId,
    mapping && typeof mapping === "object" ? { ...mapping } : {},
  );
}

export function getEquipmentById(gameId, id) {
  if (!id) return null;
  return getEquipment(gameId).find((item) => item.id === id) ?? null;
}

export function getEquipmentIdFromSettingValue(gameId, value) {
  if (!value) return "";
  if (getEquipmentById(gameId, value)) return value;

  const normalized = String(value).replace(/_/g, " ").trim();
  const equipment = getEquipment(gameId);
  const byLabel = equipment.find((item) => item.label && item.label === normalized);
  if (byLabel?.id) return byLabel.id;
  const normalizedLower = normalized.toLowerCase();
  const byLabelInsensitive = equipment.find((item) => item.label?.toLowerCase() === normalizedLower);
  if (byLabelInsensitive?.id) return byLabelInsensitive.id;

  const lookupKey = normalizeEquipmentLookup(value);
  return equipment.find((item) => (
    normalizeEquipmentLookup(item.id) === lookupKey
    || normalizeEquipmentLookup(item.label) === lookupKey
  ))?.id ?? "";
}

export function getDefaultEquipmentIdForCharacter(gameId, characterName) {
  const mapping = equipmentMappingsByGame.get(normalizeGameId(gameId)) ?? {};
  if (!Object.prototype.hasOwnProperty.call(mapping, characterName)) return "";
  return getEquipmentIdFromSettingValue(gameId, mapping[characterName]);
}

export function getPredefinedEquipmentIdForCharacter(gameId, characterName) {
  return getDefaultEquipmentIdForCharacter(gameId, characterName);
}

export function getDefaultEquipmentForCharacter(gameId, characterName) {
  return getEquipmentById(gameId, getDefaultEquipmentIdForCharacter(gameId, characterName));
}

export function getObsCharacterRankForGame(gameId, characterName) {
  const overrides = getGameConfig(gameId).obsCharacterRanks ?? {};
  return overrides[characterName] === "A" ? "A" : "S";
}

export function getDefaultScores(gameId = DEFAULT_GAME_ID) {
  const scores = {
    win: 0,
    lose: 0,
    noDoi: 0,
    noBa: 0,
    standardHistory: [],
    limitedHistory: [],
  };
  for (const name of createGameCatalog(gameId).defaultSelected) scores[name] = 0;
  return scores;
}
