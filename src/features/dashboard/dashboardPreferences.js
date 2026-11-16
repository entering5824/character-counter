const SECTION_IDS = ["main", "limited", "standard"];
const COUNTER_IDS = ["win", "lose", "noDoi", "noBa"];
const DENSITIES = new Set(["compact", "comfortable", "spacious"]);

export const DEFAULT_DASHBOARD_PREFERENCES = Object.freeze({
  theme: "dark",
  density: "comfortable",
  sections: [...SECTION_IDS],
  collapsedSections: [],
  hiddenCounters: [],
  confirmDestructiveActions: true,
  counterFeedbackSound: false,
  keyboardShortcuts: {
    win: "w",
    lose: "l",
    undo: "z",
    redo: "y",
  },
});

function uniqueStrings(value, maxItems = 200, maxLength = 120) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const result = [];
  for (const item of value) {
    const normalized = String(item ?? "").trim().slice(0, maxLength);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(normalized);
    if (result.length >= maxItems) break;
  }
  return result;
}

function normalizeSections(value) {
  const requested = uniqueStrings(value, SECTION_IDS.length, 24).filter((item) => SECTION_IDS.includes(item));
  return [...requested, ...SECTION_IDS.filter((item) => !requested.includes(item))];
}

function normalizeKeyboardShortcuts(value) {
  const current = value && typeof value === "object" ? value : {};
  const normalizeKey = (key, fallback) => {
    const normalized = String(current[key] ?? fallback).trim().toLowerCase().slice(0, 1);
    return /^[a-z0-9]$/.test(normalized) ? normalized : fallback;
  };
  return {
    win: normalizeKey("win", "w"),
    lose: normalizeKey("lose", "l"),
    undo: normalizeKey("undo", "z"),
    redo: normalizeKey("redo", "y"),
  };
}

export function normalizeDashboardPreferences(input = {}) {
  const source = input && typeof input === "object" ? input : {};
  return {
    theme: source.theme === "light" ? "light" : "dark",
    density: DENSITIES.has(source.density) ? source.density : DEFAULT_DASHBOARD_PREFERENCES.density,
    sections: normalizeSections(source.sections),
    collapsedSections: uniqueStrings(source.collapsedSections, SECTION_IDS.length, 24)
      .filter((item) => SECTION_IDS.includes(item)),
    hiddenCounters: uniqueStrings(source.hiddenCounters, COUNTER_IDS.length, 24)
      .filter((item) => COUNTER_IDS.includes(item)),
    confirmDestructiveActions: source.confirmDestructiveActions !== false,
    counterFeedbackSound: source.counterFeedbackSound === true,
    keyboardShortcuts: normalizeKeyboardShortcuts(source.keyboardShortcuts),
  };
}

export function mergeDashboardPreferences(current, patch) {
  const base = normalizeDashboardPreferences(current);
  const nextPatch = patch && typeof patch === "object" ? patch : {};
  return normalizeDashboardPreferences({
    ...base,
    ...nextPatch,
    keyboardShortcuts: {
      ...base.keyboardShortcuts,
      ...(nextPatch.keyboardShortcuts && typeof nextPatch.keyboardShortcuts === "object"
        ? nextPatch.keyboardShortcuts
        : {}),
    },
  });
}

export function getDashboardPreferenceFields() {
  return Object.keys(DEFAULT_DASHBOARD_PREFERENCES);
}
