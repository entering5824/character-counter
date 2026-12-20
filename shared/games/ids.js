// New games inherit the standard two-pool rules and a compatible OBS preset.
export const definitions = [
  { id: "gi", label: "Genshin Impact", aliases: ["genshin", "genshin-impact"], folder: "genshin-impact", equipment: "weapons", preset: "gi" },
  { id: "hsr", label: "Honkai: Star Rail", aliases: ["star-rail", "honkai", "honkai-star-rail"], folder: "honkai-star-rail", equipment: "light-cones", preset: "hsr" },
  { id: "zzz", label: "Zenless Zone Zero", aliases: ["zenless-zone-zero"], folder: "zenless-zone-zero", equipment: "w-engines", preset: "zzz", ranks: { Piper: "A", Lucia: "A" } },
  { id: "ww", label: "Wuthering Waves", aliases: ["wuwa", "wuthering-waves"], folder: "wuthering-waves", equipment: "weapons", preset: "ww" },
  { id: "demo", enabled: false, label: "Demo", aliases: ["demo-game"], preset: "hsr",
    theme: { logo: "/games/demo/logo.webp", wallpaper: "/games/demo/background.webp", accent: "#86E5CF", short: "DM", mark: "D" },
    equipmentLabel: "Vũ khí" },
];

export function buildRegistry(entries) {
  /** @type {Record<string, (typeof definitions)[number]>} */
  const games = {};
  const reserved = new Set();
  for (const game of entries) {
    if (game.enabled === false) continue;
    const aliases = [game.id, ...(game.aliases || [])];
    for (const key of aliases) {
      if (!/^[a-z][a-z0-9-]*$/.test(key) || key in Object.prototype || reserved.has(key)) throw Error("Invalid or duplicate game key " + key);
      reserved.add(key);
    }
    if (!game.label || !["gi", "hsr", "zzz", "ww"].includes(game.preset)) throw Error("Invalid game preset");
    games[game.id] = Object.freeze({ ...game, aliases: Object.freeze(aliases) });
  }
  return Object.freeze(games);
}

export const GAMES = buildRegistry(definitions);
export const GAME_IDS = Object.freeze(Object.keys(GAMES));
export const GAME_ID_ALIASES = Object.freeze(Object.fromEntries(GAME_IDS.map(id => [id, GAMES[id].aliases])));
export function canonicalGameId(value) {
  const key = String(value ?? '').trim().toLowerCase();
  return Object.keys(GAME_ID_ALIASES).find((game) => GAME_ID_ALIASES[game].includes(key)) || null;
}
