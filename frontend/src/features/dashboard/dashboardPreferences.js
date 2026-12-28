const SECTION_IDS = ["main", "limited", "standard"];
const COUNTER_IDS = ["win", "lose", "noDoi"];
const DENSITIES = new Set(["compact", "comfortable", "spacious"]);

export const DEFAULT_DASHBOARD_PREFERENCES = Object.freeze({
  theme: "dark",
  density: "comfortable",
  sections: [...SECTION_IDS],
  collapsedSections: [],
  standardCollapseHintSeen: false,
  hiddenCounters: [],
  counterFeedbackSound: false,
  shortcutsEnabled: true,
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
  const shortcuts = {
    win: normalizeKey("win", "w"),
    lose: normalizeKey("lose", "l"),
    undo: normalizeKey("undo", "z"),
    redo: normalizeKey("redo", "y"),
  };
  const bindings = Object.values(shortcuts);
  return new Set(bindings).size === bindings.length
    ? shortcuts
    : { ...DEFAULT_DASHBOARD_PREFERENCES.keyboardShortcuts };
}

/** @param {Record<string, unknown> & { density?: string }} [input] */
export function normalizeDashboardPreferences(input = {}) {
  const source = input && typeof input === "object" ? input : {};
  return {
    theme: source.theme === "light" ? "light" : "dark",
    density: DENSITIES.has(source.density) ? source.density : DEFAULT_DASHBOARD_PREFERENCES.density,
    sections: normalizeSections(source.sections),
    collapsedSections: uniqueStrings(source.collapsedSections, SECTION_IDS.length, 24)
      .filter((item) => SECTION_IDS.includes(item)),
    standardCollapseHintSeen: source.standardCollapseHintSeen === true,
    hiddenCounters: uniqueStrings(source.hiddenCounters, COUNTER_IDS.length + 1, 24)
      .filter((item) => COUNTER_IDS.includes(item)),
    counterFeedbackSound: source.counterFeedbackSound === true,
    shortcutsEnabled: source.shortcutsEnabled !== false,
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

/** Toggle the dashboard-only Standard panel without touching scores or OBS. */
export function toggleStandardSectionPreference(current) {
  const base = normalizeDashboardPreferences(current);
  return {
    ...base,
    collapsedSections: base.collapsedSections.includes("standard")
      ? base.collapsedSections.filter(section => section !== "standard")
      : [...base.collapsedSections, "standard"],
    standardCollapseHintSeen: true,
  };
}
