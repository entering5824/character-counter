export const GAME_UI_META = Object.freeze({
  zzz: Object.freeze({
    short: "ZZZ",
    mark: "Z",
    logo: "/zenless-zone-zero-logo-by-me-kip-v0-j0ojh2twl45d1.webp",
    tone: "cyan",
    accent: "#38bdf8",
    accent2: "#8b5cf6",
    glowHsl: "199 89 60",
    soft: "rgba(56, 189, 248, 0.14)",
    label: "Neo cyan",
  }),
  gi: Object.freeze({
    short: "GI",
    mark: "✦",
    logo: "/Genshin_Impact.webp",
    tone: "emerald",
    accent: "#34d399",
    accent2: "#fbbf24",
    glowHsl: "158 64 52",
    soft: "rgba(52, 211, 153, 0.14)",
    label: "Verdant gold",
  }),
  hsr: Object.freeze({
    short: "HSR",
    mark: "✧",
    logo: "/hsr.webp",
    tone: "violet",
    accent: "#a78bfa",
    accent2: "#38bdf8",
    glowHsl: "255 92 76",
    soft: "rgba(167, 139, 250, 0.15)",
    label: "Stellar violet",
  }),
  ww: Object.freeze({
    short: "WW",
    mark: "◇",
    logo: "/ww.webp",
    tone: "sky",
    accent: "#7dd3fc",
    accent2: "#22c55e",
    glowHsl: "199 95 74",
    soft: "rgba(125, 211, 252, 0.14)",
    label: "Aero sky",
  }),
});

export function getGameUiMeta(gameId) {
  return GAME_UI_META[gameId] ?? GAME_UI_META.zzz;
}

export function getGameAccentStyle(gameId) {
  const meta = getGameUiMeta(gameId);
  return {
    "--cc-game-accent": meta.accent,
    "--cc-game-accent-2": meta.accent2,
    "--cc-game-accent-soft": meta.soft,
  };
}
