import { AVAILABLE_CHARACTERS, DEFAULT_SELECTED } from "./constants.js";

export const MAX_SCORE = 99999;

const isWEngineKey = (key) => typeof key === "string" && key.startsWith("we:");
const isStandardCharacter = (key) => DEFAULT_SELECTED.includes(key);
const isLimitedCharacter = (key) => AVAILABLE_CHARACTERS.some((c) => c.name === key) && !isStandardCharacter(key);
const VALID_CHARACTER_NAMES = new Set(AVAILABLE_CHARACTERS.map((c) => c.name));

function clampNonNegative(value) {
  return Math.min(MAX_SCORE, value < 0 ? 0 : value);
}

function ensureHistory(arr) {
  return Array.isArray(arr) ? arr : [];
}

function toCount(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 0;
  return clampNonNegative(Math.trunc(numeric));
}

export function normalizeSelected(value) {
  if (!Array.isArray(value)) return DEFAULT_SELECTED;

  const seen = new Set();
  const next = [];
  for (const name of value) {
    if (typeof name !== "string") continue;
    if (!VALID_CHARACTER_NAMES.has(name) || seen.has(name)) continue;
    seen.add(name);
    next.push(name);
  }

  return next.length ? next : DEFAULT_SELECTED;
}

export function normalizeScores(value) {
  const input = value && typeof value === "object" ? value : {};
  const next = getScoreDefaultsWithKnownKeys(input);

  for (const [key, raw] of Object.entries(input)) {
    if (key === "standardHistory" || key === "limitedHistory") continue;
    if (!isWEngineKey(key) && !VALID_CHARACTER_NAMES.has(key) && !["win", "lose", "noDoi", "noBa"].includes(key)) continue;
    next[key] = toCount(raw);
  }

  next.standardHistory = ensureHistory(input.standardHistory).filter((key) => isStandardCharacter(key));
  next.limitedHistory = ensureHistory(input.limitedHistory).filter(
    (key) => isLimitedCharacter(key) || isWEngineKey(key),
  );

  const derived = computeDerivedGlobal(next);
  next.win = derived.win;
  next.lose = derived.lose;

  return next;
}

function getScoreDefaultsWithKnownKeys(input) {
  const defaults = {
    win: 0,
    lose: 0,
    noDoi: 0,
    noBa: 0,
    standardHistory: [],
    limitedHistory: [],
  };

  for (const name of DEFAULT_SELECTED) defaults[name] = 0;
  for (const key of Object.keys(input ?? {})) {
    if (VALID_CHARACTER_NAMES.has(key) || isWEngineKey(key)) defaults[key] = 0;
  }

  return defaults;
}

function getStandardLose(scores) {
  return DEFAULT_SELECTED.reduce((sum, name) => sum + toCount(scores[name]), 0);
}

function getLimitedCharacterWin(scores) {
  return AVAILABLE_CHARACTERS.reduce((sum, c) => {
    if (DEFAULT_SELECTED.includes(c.name)) return sum;
    return sum + toCount(scores[c.name]);
  }, 0);
}

function getLimitedWEngineWin(scores) {
  return Object.entries(scores).reduce((sum, [key, value]) => {
    if (!isWEngineKey(key)) return sum;
    return sum + toCount(value);
  }, 0);
}

export function computeDerivedGlobal(scores) {
  const lose = getStandardLose(scores);
  const limitedCharsWin = getLimitedCharacterWin(scores);
  const limitedWEngineWin = getLimitedWEngineWin(scores);
  return { win: limitedCharsWin + limitedWEngineWin, lose };
}

/**
 * Apply a score delta with auto-sync rules.
 *
 * Rules:
 * - Incrementing a Standard character auto-increments LOSE.
 * - Decrementing a Standard character auto-decrements LOSE.
 * - Incrementing a Limited character or W-Engine auto-increments WIN.
 * - Decrementing a Limited character or W-Engine auto-decrements WIN.
 * - Decrementing LOSE triggers a "smart undo": it will decrement the most recently
 *   incremented Standard character (if any) while also decrementing LOSE.
 * - Decrementing WIN triggers a "smart undo": it will decrement the most recently
 *   incremented Limited character/W-Engine (if any) while also decrementing WIN.
 *
 * Global win/lose are always kept in sync with the summed computed values.
 */
export function applyScoreDelta(scores, key, delta) {
  if (!delta) return scores;

  const next = { ...scores };
  next.standardHistory = ensureHistory(next.standardHistory);
  next.limitedHistory = ensureHistory(next.limitedHistory);

  const change = (targetKey, d) => {
    const prev = Number(next[targetKey] ?? 0);
    next[targetKey] = clampNonNegative(prev + d);
  };

  const pushHistory = (char, count = 1) => {
    for (let i = 0; i < count; i += 1) {
      next.standardHistory.push(char);
    }
  };

  const popHistory = () => {
    if (!next.standardHistory.length) return null;
    return next.standardHistory.pop() ?? null;
  };

  const removeFromHistory = (char, count = 1) => {
    for (let i = 0; i < count; i += 1) {
      const idx = next.standardHistory.lastIndexOf(char);
      if (idx === -1) break;
      next.standardHistory.splice(idx, 1);
    }
  };

  const applyToStandard = (d) => {
    change(key, d);
    if (d > 0) pushHistory(key, d);
    else if (d < 0) removeFromHistory(key, -d);
  };

  const applyToLimitedOrWEngine = (d) => {
    change(key, d);
    if (d > 0) {
      for (let i = 0; i < d; i += 1) next.limitedHistory.push(key);
    } else if (d < 0) {
      for (let i = 0; i < -d; i += 1) {
        const idx = next.limitedHistory.lastIndexOf(key);
        if (idx === -1) break;
        next.limitedHistory.splice(idx, 1);
      }
    }
  };

  if (key === "lose") {
    if (delta < 0) {
      const last = popHistory();
      if (last) change(last, -1);
    }
    // ignore positive delta (derived from character increments)
  } else if (key === "win") {
    if (delta < 0) {
      while (next.limitedHistory.length) {
        const last = next.limitedHistory.pop();
        if (!last) continue;
        const currentValue = Number(next[last] ?? 0);
        if (currentValue > 0) {
          change(last, -1);
          break;
        }
      }
    }
    // ignore positive delta (derived from character increments)
  } else if (isStandardCharacter(key)) {
    applyToStandard(delta);
  } else if (isLimitedCharacter(key) || isWEngineKey(key)) {
    applyToLimitedOrWEngine(delta);
  } else {
    change(key, delta);
  }

  const derived = computeDerivedGlobal(next);
  next.win = derived.win;
  next.lose = derived.lose;

  return next;
}
