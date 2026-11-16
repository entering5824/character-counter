export const GAME_ASSET_FOLDERS = Object.freeze({
  gi: Object.freeze({ game: "genshin-impact", weapon: "weapons" }),
  hsr: Object.freeze({ game: "honkai-star-rail", weapon: "light-cones" }),
  ww: Object.freeze({ game: "wuthering-waves", weapon: "weapons" }),
  zzz: Object.freeze({ game: "zzz", weapon: "w-engines" }),
});

export function assetPrefix(game, kind) {
  const folders = GAME_ASSET_FOLDERS[game];
  if (!folders) return null;
  const folder = kind === "weapon" ? folders.weapon : "characters";
  return `assets/games/${folders.game}/${folder}`;
}

export function assetPublicUrl(config, storagePath, version = '') {
  const base = config.assetBaseUrl || (config.supabaseUrl ? `${config.supabaseUrl}/storage/v1/object/public/${config.supabaseBucket}` : "");
  if (!base || !storagePath || storagePath.startsWith('/') || storagePath.includes('\\') || storagePath.split('/').some((part) => part === '..' || part === '.')) return null;
  const url = `${base.replace(/\/+$/, "")}/${storagePath.split('/').map(encodeURIComponent).join('/')}`;
  return version ? `${url}?v=${encodeURIComponent(version)}` : url;
}
