export const GAMES = ["gi", "hsr", "zzz", "ww"];
const DENSITIES = ["compact", "comfortable", "spacious"];
const APPEARANCE_PREFIX = "rebuild:admin-appearance:";
export function readAppearance(storage, game) {
  try {
    const data = JSON.parse(storage.getItem(`${APPEARANCE_PREFIX}${game}`) || "null");
    return { mode: data?.mode === "neutral" ? "neutral" : "game", density: DENSITIES.includes(data?.density) ? data.density : "comfortable" };
  } catch { return { mode: "game", density: "comfortable" }; }
}
export function writeAppearance(storage, game, appearance) {
  if (!GAMES.includes(game) || !["neutral", "game"].includes(appearance.mode) || !DENSITIES.includes(appearance.density)) throw new Error("invalid appearance");
  let existing = {};
  try { const value = JSON.parse(storage.getItem(`${APPEARANCE_PREFIX}${game}`) || "null"); if (value && typeof value === "object" && !Array.isArray(value)) existing = value; } catch { /* Replace invalid settings with the new values. */ }
  storage.setItem(`${APPEARANCE_PREFIX}${game}`, JSON.stringify({ ...existing, mode: appearance.mode, density: appearance.density }));
}
