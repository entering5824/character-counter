import { normalizeSlug, toCharacterViewModel } from "../assets.js";
import { DEFAULT_GAME_ID, getGameConfig, normalizeGameId } from "./registry.js";

export const STORAGE_SELECTED = "selectedCharacters";

const equipmentMappingsByGame = new Map();
const catalogCache = new Map();
const runtimeCatalogOverrides = new Map();

function normalizeEquipmentLookup(value) {
  return String(value ?? "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

function emptyCatalog(gameId) {
  const normalizedGameId = normalizeGameId(gameId);
  const config = getGameConfig(normalizedGameId);
  return Object.freeze({
    gameId: normalizedGameId,
    config,
    iconFiles: [],
    equipmentFiles: [],
    availableCharacters: Object.freeze([]),
    defaultSelected: Object.freeze(config.defaultSelected ?? []),
    equipment: Object.freeze([{ id: "", label: "-", slug: "", image: null }]),
  });
}

export function createGameCatalog(gameId = DEFAULT_GAME_ID) {
  const normalizedGameId = normalizeGameId(gameId);
  const runtimeCatalog = runtimeCatalogOverrides.get(normalizedGameId);
  if (runtimeCatalog) return runtimeCatalog;

  const cached = catalogCache.get(normalizedGameId);
  if (cached) return cached;

  const catalog = emptyCatalog(normalizedGameId);
  catalogCache.set(normalizedGameId, catalog);
  return catalog;
}

export function createCatalogFromRuntime(gameId = DEFAULT_GAME_ID, payload = {}) {
  const normalizedGameId = normalizeGameId(gameId);
  const config = getGameConfig(normalizedGameId);
  const limited = Array.isArray(payload.limited) ? payload.limited : [];
  const standard = Array.isArray(payload.standard) ? payload.standard : [];
  const characters = [...limited, ...standard]
    .filter((character) => character?.name)
    .map((character) => toCharacterViewModel({
      ...character,
      game: character.game ?? normalizedGameId,
    }));

  const defaultSelected = standard
    .map((character) => character.slug || character.name)
    .filter(Boolean);

  const equipmentBySlug = new Map();
  for (const equipment of [...(payload.weapons || []), ...characters.map((character) => character.equipment)].filter(Boolean)) {
    const slug = normalizeSlug(equipment?.slug);
    if (!slug || equipmentBySlug.has(slug)) continue;
    equipmentBySlug.set(slug, {
      id: slug,
      label: equipment.name ?? slug,
      slug,
      image: equipment.image ?? null,
      assetVersion: equipment.assetVersion ?? "",
    });
  }

  return Object.freeze({
    gameId: normalizedGameId,
    config,
    iconFiles: Object.freeze(characters.map((character) => `${character.slug}.webp`).filter(Boolean)),
    equipmentFiles: Object.freeze([...equipmentBySlug.keys()].map((slug) => `${slug}.webp`)),
    availableCharacters: Object.freeze(characters),
    defaultSelected: Object.freeze(defaultSelected),
    equipment: Object.freeze([
      { id: "", label: "-", slug: "", image: null },
      ...equipmentBySlug.values(),
    ]),
  });
}

export function setRuntimeCharacterCatalog(gameId, payload) {
  const normalizedGameId = normalizeGameId(gameId);
  const catalog = createCatalogFromRuntime(normalizedGameId, payload);
  runtimeCatalogOverrides.set(normalizedGameId, catalog);
  return catalog;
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
    || normalizeEquipmentLookup(item.slug) === lookupKey
  ))?.id ?? "";
}

export function getDefaultEquipmentIdForCharacter(gameId, characterName) {
  const mapping = equipmentMappingsByGame.get(normalizeGameId(gameId)) ?? {};
  if (!Object.prototype.hasOwnProperty.call(mapping, characterName)) return "";
  return getEquipmentIdFromSettingValue(gameId, mapping[characterName]);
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
