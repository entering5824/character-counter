export const GAME_ID_ALIASES = Object.freeze({
  gi: ['gi', 'genshin', 'genshin-impact'],
  hsr: ['hsr', 'star-rail', 'honkai', 'honkai-star-rail'],
  ww: ['ww', 'wuwa', 'wuthering-waves'],
  zzz: ['zzz', 'zenless-zone-zero'],
});
export function canonicalGameId(value) {
  const key = String(value ?? '').trim().toLowerCase();
  return Object.keys(GAME_ID_ALIASES).find((game) => GAME_ID_ALIASES[game].includes(key)) || null;
}
export function gameIdAliases(value) { return GAME_ID_ALIASES[canonicalGameId(value)] || []; }
