import { GAMES, GAME_IDS } from "../../../../../shared/games/ids.js";
import { translate } from "../../i18n/language.js";
/** @typedef {"zzz" | "gi" | "hsr" | "ww"} GameId */
/** @typedef {{short: string, logo: string, wallpaper: string, accent: string, rarity: (value: unknown) => string, elements: Readonly<Record<string, string>>, weaponTerm: string, mark: string, tone: string, accent2: string, canvas: string, surface: string, surfaceRaised: string, glowHsl: string, label: string}} GameTheme */

/** @type {Readonly<Record<GameId, GameTheme>>} */
const presets = Object.freeze({
  zzz: Object.freeze({
    short: "ZZZ",
    wallpaper: "/backgrounds/zzz.webp",
    mark: "Z",
    logo: "/zenless-zone-zero-logo-by-me-kip-v0-j0ojh2twl45d1.webp",
    tone: "acid",
    accent: "#DFFF45",
    accent2: "#a5e85b",
    canvas: "#080b12",
    surface: "#111722",
    surfaceRaised: "#182130",
    glowHsl: "199 89 60",
    label: "Urban acid",
    weaponTerm: "W-Engine",
    rarity: (rarity) => {
      const value = String(rarity ?? "").trim().toUpperCase();
      return ["A", "S"].includes(value) ? value : /^\d+$/.test(value) ? `${value}★` : "";
    },
    elements: Object.freeze({ Physical: "⚔", Fire: "🔥", Ice: "❄", Electric: "⚡", Ether: "◈" }),
  }),
  gi: Object.freeze({
    short: "GI",
    wallpaper: "/backgrounds/gi.webp",
    mark: "✦",
    logo: "/Genshin_Impact.webp",
    tone: "emerald",
    accent: "#E8CA86",
    accent2: "#69cdb4",
    canvas: "#09110e",
    surface: "#111a15",
    surfaceRaised: "#1b281f",
    glowHsl: "158 64 52",
    label: "Verdant gold",
    weaponTerm: translate("Vũ khí"),
    rarity: (rarity) => /^\d+$/.test(String(rarity ?? "").trim()) ? `${rarity}★` : "",
    elements: Object.freeze({ Pyro: "🔥", Hydro: "💧", Anemo: "🌀", Electro: "⚡", Dendro: "🌿", Cryo: "❄", Geo: "◆" }),
  }),
  hsr: Object.freeze({
    short: "HSR",
    wallpaper: "/backgrounds/hsr.webp",
    mark: "✧",
    logo: "/hsr.webp",
    tone: "violet",
    accent: "#AB8CFF",
    accent2: "#38bdf8",
    canvas: "#0d0a16",
    surface: "#171321",
    surfaceRaised: "#211b31",
    glowHsl: "255 92 76",
    label: "Stellar violet",
    weaponTerm: translate("Nón Ánh Sáng"),
    rarity: (rarity) => /^\d+$/.test(String(rarity ?? "").trim()) ? `${rarity}★` : "",
    elements: Object.freeze({ Fire: "🔥", Ice: "❄", Lightning: "⚡", Wind: "🌀", Quantum: "✦", Imaginary: "◈", Physical: "⚔" }),
  }),
  ww: Object.freeze({
    short: "WW",
    wallpaper: "/backgrounds/ww.webp",
    mark: "◇",
    logo: "/ww.webp",
    tone: "sky",
    accent: "#78D8FF",
    accent2: "#49c5bd",
    canvas: "#081116",
    surface: "#101b20",
    surfaceRaised: "#19282e",
    glowHsl: "199 95 74",
    label: "Aero sky",
    weaponTerm: translate("Vũ khí"),
    rarity: (rarity) => /^\d+$/.test(String(rarity ?? "").trim()) ? `${rarity}★` : "",
    elements: Object.freeze({ Fusion: "🔥", Glacio: "❄", Aero: "🌀", Electro: "⚡", Spectro: "☼", Havoc: "◉" }),
  }),
});

export const GAME_THEMES = Object.freeze(Object.fromEntries(GAME_IDS.map(id => {
  const game = GAMES[id];
  const preset = presets[game.preset];
  return [id, Object.freeze({ ...preset, ...game.theme,
    weaponTerm: game.equipmentLabel ? translate(game.equipmentLabel) : preset.weaponTerm,
  })];
})));

export function getGameUiMeta(gameId) {
  return GAME_THEMES[gameId] ?? GAME_THEMES.zzz;
}

export function getCharacterElementSymbol(theme, character) {
  const element = character?.element
    ?? character?.elementType
    ?? character?.attribute
    ?? character?.vision
    ?? character?.combatType
    ?? character?.damageType;
  if (!element) return "";
  const key = String(element).trim().toLocaleLowerCase("en");
  const match = Object.entries(theme?.elements ?? {}).find(([name]) => name.toLocaleLowerCase("en") === key);
  return match?.[1] ?? "";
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
    "--accent": neutral ? "#d9bd87" : meta.accent,
    "--wallpaper": `url('${meta.wallpaper}')`,
    "--cc-game-background": `url('${meta.wallpaper}')`,
    "--cc-game-accent-soft": "color-mix(in srgb, var(--cc-game-accent) 14%, transparent)",
    "--cc-game-accent-2-soft": "color-mix(in srgb, var(--cc-game-accent-2) 14%, transparent)",
  };
}
