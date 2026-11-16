export const GAME_UI_META = Object.freeze({
  zzz: Object.freeze({
    short: "ZZZ",
    background: "/backgrounds/zzz.webp",
    mark: "Z",
    logo: "/zenless-zone-zero-logo-by-me-kip-v0-j0ojh2twl45d1.webp",
    tone: "acid",
    accent: "#e5f05a",
    accent2: "#a5e85b",
    canvas: "#080b12",
    surface: "#111722",
    surfaceRaised: "#182130",
    glowHsl: "199 89 60",
    label: "Urban acid",
  }),
  gi: Object.freeze({
    short: "GI",
    background: "/backgrounds/gi.webp",
    mark: "✦",
    logo: "/Genshin_Impact.webp",
    tone: "emerald",
    accent: "#e6c983",
    accent2: "#69cdb4",
    canvas: "#09110e",
    surface: "#111a15",
    surfaceRaised: "#1b281f",
    glowHsl: "158 64 52",
    label: "Verdant gold",
  }),
  hsr: Object.freeze({
    short: "HSR",
    background: "/backgrounds/hsr.webp",
    mark: "✧",
    logo: "/hsr.webp",
    tone: "violet",
    accent: "#a78bfa",
    accent2: "#38bdf8",
    canvas: "#0d0a16",
    surface: "#171321",
    surfaceRaised: "#211b31",
    glowHsl: "255 92 76",
    label: "Stellar violet",
  }),
  ww: Object.freeze({
    short: "WW",
    background: "/backgrounds/ww.webp",
    mark: "◇",
    logo: "/ww.webp",
    tone: "sky",
    accent: "#7dd3fc",
    accent2: "#49c5bd",
    canvas: "#081116",
    surface: "#101b20",
    surfaceRaised: "#19282e",
    glowHsl: "199 95 74",
    label: "Aero sky",
  }),
});

export function getGameUiMeta(gameId) {
  return GAME_UI_META[gameId] ?? GAME_UI_META.zzz;
}

export function getGameAccentStyle(gameId, mode = "game") {
  const meta = getGameUiMeta(gameId);
  const neutral = mode === "neutral";
  return {
    "--cc-game-accent": neutral ? "#d9bd87" : meta.accent,
    "--cc-game-accent-2": neutral ? "#9d8cff" : meta.accent2,
    "--cc-game-canvas": meta.canvas,
    "--cc-game-surface": meta.surface,
    "--cc-game-surface-raised": meta.surfaceRaised,
    "--cc-game-background": `url('${meta.background}')`,
    "--cc-game-accent-soft": "color-mix(in srgb, var(--cc-game-accent) 14%, transparent)",
    "--cc-game-accent-2-soft": "color-mix(in srgb, var(--cc-game-accent-2) 14%, transparent)",
  };
}
