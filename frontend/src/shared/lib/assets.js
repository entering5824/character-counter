import { canonicalGameId } from "../../../../shared/games/ids.js";

export const GAME_ASSET_FOLDERS = Object.freeze({
  gi: Object.freeze({ game: "genshin-impact", equipment: "weapons" }),
  hsr: Object.freeze({ game: "honkai-star-rail", equipment: "light-cones" }),
  ww: Object.freeze({ game: "wuthering-waves", equipment: "weapons" }),
  zzz: Object.freeze({ game: "zenless-zone-zero", equipment: "w-engines" }),
});

const CHARACTER_FILE_ALIASES = Object.freeze({
  gi: Object.freeze({ ayaka: "kamisato-ayaka", ayato: "kamisato-ayato", heizou: "shikanoin-heizou", itto: "arataki-itto", kazuha: "kaedehara-kazuha" }),
  ww: Object.freeze({ shorekeeper: "the-shorekeeper" }),
  zzz: Object.freeze({ astra: "astra-yao", "orphie-and-magus": "orphie-magus", "von-lycaon": "lycaon" }),
});

const EQUIPMENT_FILE_ALIASES = Object.freeze({
  zzz: Object.freeze({ "roaring-fur-nace": "roaring-furnace" }),
});

export function normalizeGameId(value) { return canonicalGameId(value); }

export function normalizeSlug(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/_/g, "-")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function getCharacterImagePath(game, slug) {
  const normalizedGame = normalizeGameId(game);
  const normalizedSlug = normalizeSlug(slug);

  const folders = GAME_ASSET_FOLDERS[normalizedGame];
  if (!folders || !normalizedSlug) {
    return null;
  }

  const filename = CHARACTER_FILE_ALIASES[normalizedGame]?.[normalizedSlug] || normalizedSlug;
  return `assets/games/${folders.game}/characters/${filename}.webp`;
}

export function getEquipmentImagePath(game, slug) {
  const normalizedGame = normalizeGameId(game);
  const normalizedSlug = normalizeSlug(slug);

  const folders = GAME_ASSET_FOLDERS[normalizedGame];
  if (!folders || !normalizedSlug) {
    return null;
  }

  const filename = EQUIPMENT_FILE_ALIASES[normalizedGame]?.[normalizedSlug] || normalizedSlug;
  return `assets/games/${folders.game}/${folders.equipment}/${filename}.webp`;
}

export function toCharacterViewModel(character) {
  const equipment = character?.equipment;
  return {
    ...character, game: normalizeGameId(character?.game),
    poolType: character?.poolType ?? (character?.pool === "standard" ? "standard" : "limited"),
    sortOrder: Number(character?.sortOrder ?? character?.order ?? 0),
    isActive: character?.isActive ?? character?.active !== false,
    image: character?.image ?? character?.characterImageUrl ?? null,
    characterImageUrl: character?.characterImageUrl ?? character?.image ?? null,
    equipmentId: equipment?.slug ?? null,
    equipment: equipment ? { ...equipment, id: equipment.slug, label: equipment.name, image: equipment.image ?? equipment.equipmentImageUrl ?? null } : null,
  };
}

function encodeSvg(svg) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function createAssetFallback(label = "?") {
  const words = String(label || "?").trim().split(/\s+/).filter(Boolean);
  const initials = (words.length > 1 ? words.slice(0, 2).map((word) => Array.from(word)[0]).join("") : Array.from(words[0] || "?").slice(0, 2).join("")).toLocaleUpperCase();
  const clean = initials.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[char]);
  return encodeSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160" role="img" aria-label="missing asset"><defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#171522"/><stop offset="1" stop-color="#312e81"/></linearGradient></defs><rect width="160" height="160" rx="34" fill="url(#g)"/><path d="M28 118 63 74l24 28 16-20 29 36H28Z" fill="#a78bfa" opacity=".35"/><circle cx="105" cy="53" r="14" fill="#38bdf8" opacity=".42"/><text x="80" y="88" text-anchor="middle" font-family="Inter,Segoe UI,Arial" font-size="34" font-weight="900" fill="#f8fafc">${clean}</text></svg>`);
}

export function getCachedAssetUrl(src, fallbackLabel) {
  return src || createAssetFallback(fallbackLabel);
}

export function handleImageFallback(event) {
  const img = event.currentTarget;
  if (img.dataset.fallbackApplied === "1") return;
  img.dataset.fallbackApplied = "1";
  img.dataset.assetState = "error";
  img.src = createAssetFallback(img.alt || img.dataset.fallbackLabel || "CC");
}

export function handleImageLoad(event) {
  const image = event.currentTarget;
  image.dataset.assetState = image.dataset.fallbackApplied === "1" ? "error" : !image.dataset.originalSrc ? "fallback" : "loaded";
}
