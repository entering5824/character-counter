import { createGameCatalog } from "./constants.js";
import { DEFAULT_GAME_ID, isGameId } from "./games/registry.js";

export const MAX_SCORE = 99999;
const SPECIAL_SCORE_KEYS = new Set(["win", "lose", "noDoi", "noBa"]);

const isEquipmentKey = (key) => typeof key === "string" && key.startsWith("eq:");
const isLegacyEquipmentKey = (key) => typeof key === "string" && key.startsWith("we:");
const toEquipmentKey = (key) => isLegacyEquipmentKey(key) ? `eq:${key.slice(3)}` : key;

function resolveGameAndValue(gameOrValue, maybeValue) {
  return isGameId(gameOrValue)
    ? [gameOrValue, maybeValue]
    : [DEFAULT_GAME_ID, gameOrValue];
}

function getRules(gameId) {
  const catalog = createGameCatalog(gameId);
  const standardNames = new Set(catalog.defaultSelected);
  const validNames = new Set(catalog.availableCharacters.map((character) => character.name));
  return {
    catalog,
    standardNames,
    validNames,
    isStandardCharacter: (key) => standardNames.has(key),
    isLimitedCharacter: (key) => validNames.has(key) && !standardNames.has(key),
  };
}

function clampNonNegative(value) {
  return Math.min(MAX_SCORE, value < 0 ? 0 : value);
}

function ensureHistory(value) {
  return Array.isArray(value) ? value : [];
}

function toCount(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 0;
  return clampNonNegative(Math.trunc(numeric));
}

export function normalizeSelected(gameOrValue, maybeValue) {
  const [gameId, value] = resolveGameAndValue(gameOrValue, maybeValue);
  const { catalog, validNames } = getRules(gameId);
  if (!Array.isArray(value)) return [...catalog.defaultSelected];

  const seen = new Set();
  const selected = [];
  for (const name of value) {
    if (typeof name !== "string" || !validNames.has(name) || seen.has(name)) continue;
    seen.add(name);
    selected.push(name);
  }
  return selected.length > 0 ? selected : [...catalog.defaultSelected];
}

export function normalizeScores(gameOrValue, maybeValue) {
  const [gameId, value] = resolveGameAndValue(gameOrValue, maybeValue);
  const input = value && typeof value === "object" ? value : {};
  const rules = getRules(gameId);
  const next = {
    win: 0,
    lose: 0,
    noDoi: 0,
    noBa: 0,
    standardHistory: [],
    limitedHistory: [],
  };

  for (const name of rules.catalog.defaultSelected) next[name] = 0;
  for (const [rawKey, rawValue] of Object.entries(input)) {
    if (rawKey === "standardHistory" || rawKey === "limitedHistory") continue;
    const key = toEquipmentKey(rawKey);
    if (!isEquipmentKey(key) && !rules.validNames.has(key) && !SPECIAL_SCORE_KEYS.has(key)) continue;
    next[key] = clampNonNegative((next[key] ?? 0) + toCount(rawValue));
  }

  next.standardHistory = ensureHistory(input.standardHistory)
    .filter((key) => rules.isStandardCharacter(key));
  next.limitedHistory = ensureHistory(input.limitedHistory)
    .map(toEquipmentKey)
    .filter((key) => rules.isLimitedCharacter(key) || isEquipmentKey(key));
  return next;
}

export function computeDerivedGlobal(gameOrScores, maybeScores) {
  const [gameId, scoresValue] = resolveGameAndValue(gameOrScores, maybeScores);
  const scores = scoresValue && typeof scoresValue === "object" ? scoresValue : {};
  const { catalog, standardNames } = getRules(gameId);
  const lose = catalog.defaultSelected.reduce((sum, name) => sum + toCount(scores[name]), 0);
  const limitedCharacters = catalog.availableCharacters.reduce((sum, character) => (
    standardNames.has(character.name) ? sum : sum + toCount(scores[character.name])
  ), 0);
  const equipment = Object.entries(scores).reduce((sum, [key, value]) => (
    isEquipmentKey(toEquipmentKey(key)) ? sum + toCount(value) : sum
  ), 0);
  return { win: limitedCharacters + equipment, lose };
}

export function applyScoreDelta(gameOrScores, scoresOrKey, keyOrDelta, maybeDelta) {
  const hasGame = isGameId(gameOrScores);
  const gameId = hasGame ? gameOrScores : DEFAULT_GAME_ID;
  const scores = hasGame ? scoresOrKey : gameOrScores;
  const rawKey = hasGame ? keyOrDelta : scoresOrKey;
  const delta = hasGame ? maybeDelta : keyOrDelta;
  if (!delta) return scores;

  const key = toEquipmentKey(rawKey);
  const rules = getRules(gameId);
  const next = { ...scores };
  next.standardHistory = [...ensureHistory(next.standardHistory)];
  next.limitedHistory = ensureHistory(next.limitedHistory).map(toEquipmentKey);

  const change = (targetKey, amount) => {
    next[targetKey] = clampNonNegative(Number(next[targetKey] ?? 0) + amount);
  };
  const updateHistory = (historyKey, amount) => {
    const history = next[historyKey];
    if (amount > 0) {
      for (let index = 0; index < amount; index += 1) history.push(key);
      return;
    }
    for (let index = 0; index < -amount; index += 1) {
      const itemIndex = history.lastIndexOf(key);
      if (itemIndex === -1) break;
      history.splice(itemIndex, 1);
    }
  };

  change(key, delta);
  if (rules.isStandardCharacter(key)) updateHistory("standardHistory", delta);
  else if (rules.isLimitedCharacter(key) || isEquipmentKey(key)) updateHistory("limitedHistory", delta);
  return next;
}

export { isEquipmentKey };
