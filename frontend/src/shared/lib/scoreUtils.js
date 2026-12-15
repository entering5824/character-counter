import { applyCustomMutation, customScoreEntries, isCustomKey, readCustomCounters, replaceCustomScores } from "../../../../shared/counters/customCounters.js";
import { createGameCatalog } from "./games/catalog.js";
import { DEFAULT_GAME_ID, isGameId } from "./games/registry.js";

export const MAX_SCORE = 99999;
const SPECIAL_SCORE_KEYS = new Set(["win", "lose", "noDoi", "noBa", "blas"]);
const CANONICAL_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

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
  const keyByName = new Map(catalog.availableCharacters.map((character) => [character.name, character.slug || character.name]));
  const validNames = new Set(catalog.availableCharacters.flatMap((character) => [character.name, character.slug]).filter(Boolean));
  const validSlugs = new Set(catalog.availableCharacters.map((character) => character.slug || character.name));
  const toCharacterKey = (key) => keyByName.get(key) || key;
  return {
    catalog,
    standardNames,
    validNames,
    validSlugs,
    toCharacterKey,
    isStandardCharacter: (key) => standardNames.has(toCharacterKey(key)),
    isLimitedCharacter: (key) => validSlugs.has(toCharacterKey(key)) && !standardNames.has(toCharacterKey(key)),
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
  const { catalog, validNames, validSlugs, toCharacterKey } = getRules(gameId);
  if (!Array.isArray(value)) return [...catalog.defaultSelected];

  const seen = new Set();
  const selected = [];
  for (const name of value) {
    if (typeof name !== "string") continue;
    const key = toCharacterKey(name);
    // An older cached catalog may not include the latest roster yet.
    const valid = validNames.has(name) || validSlugs.has(key) || CANONICAL_SLUG_RE.test(key);
    if (!valid || seen.has(key)) continue;
    seen.add(key);
    selected.push(key);
  }
  return selected;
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
    ...(gameId === "gi" ? { blas: 0 } : {}),
    standardHistory: [],
    limitedHistory: [],
  };

  for (const name of rules.catalog.defaultSelected) next[name] = 0;
  for (const [rawKey, rawValue] of Object.entries(input)) {
    if (rawKey === "standardHistory" || rawKey === "limitedHistory" || isCustomKey(rawKey)) continue;
    const key = toEquipmentKey(rawKey);
    const scoreKey = !isEquipmentKey(key) && !SPECIAL_SCORE_KEYS.has(key) ? rules.toCharacterKey(key) : key;
    // Scores can arrive before the catalog, or refer to a temporarily hidden
    // character. Keep canonical IDs so a later catalog load can display them.
    if (!isEquipmentKey(scoreKey) && !rules.validSlugs.has(scoreKey) && !SPECIAL_SCORE_KEYS.has(scoreKey) && !CANONICAL_SLUG_RE.test(scoreKey)) continue;
    next[scoreKey] = clampNonNegative((next[scoreKey] ?? 0) + toCount(rawValue));
  }

  next.standardHistory = ensureHistory(input.standardHistory)
    .map((key) => rules.toCharacterKey(key))
    .filter((key) => typeof key === "string" && (rules.isStandardCharacter(key) || CANONICAL_SLUG_RE.test(key)));
  next.limitedHistory = ensureHistory(input.limitedHistory)
    .map(toEquipmentKey)
    .map((key) => (isEquipmentKey(key) ? key : rules.toCharacterKey(key)))
    .filter((key) => typeof key === "string" && (rules.isLimitedCharacter(key) || isEquipmentKey(key) || CANONICAL_SLUG_RE.test(key)));
  return {...next,...customScoreEntries(readCustomCounters(input))};
}

export function applyScoreDelta(gameOrScores, scoresOrKey, keyOrDelta, maybeDelta) {
  const hasGame = isGameId(gameOrScores);
  const gameId = hasGame ? gameOrScores : DEFAULT_GAME_ID;
  const scores = hasGame ? scoresOrKey : gameOrScores;
  const rawKey = hasGame ? keyOrDelta : scoresOrKey;
  const delta = hasGame ? maybeDelta : keyOrDelta;
  if (!delta) return scores;
  if (isCustomKey(rawKey)) {
    try { return replaceCustomScores(scores, applyCustomMutation(readCustomCounters(scores), rawKey, delta)); }
    catch { return scores; } // A stale queued action must not recreate a deleted counter.
  }

  const rules = getRules(gameId);
  const normalizedKey = toEquipmentKey(rawKey);
  const key = isEquipmentKey(normalizedKey) || SPECIAL_SCORE_KEYS.has(normalizedKey)
    ? normalizedKey
    : rules.toCharacterKey(normalizedKey);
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

  const previous = Number(next[key] ?? 0);
  change(key, delta);
  const applied = next[key] - previous;
  if (!applied) return scores;
  if (rules.isStandardCharacter(key)) updateHistory("standardHistory", applied);
  else if (rules.isLimitedCharacter(key) || isEquipmentKey(key)) updateHistory("limitedHistory", applied);
  return next;
}

export { isEquipmentKey };
