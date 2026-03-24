export const STORAGE_SELECTED = "selectedCharacters";
export const STORAGE_SCORES = "scores";
export const STORAGE_UNIQUE_W_ENGINES = "uniqueWEngines";


export const SPECIAL_ITEMS = [
  { key: "win", label: "WIN" },
  { key: "lose", label: "LOSE" },
  { key: "noDoi", label: "NỔ ĐÔI" },
  { key: "noBa", label: "NỔ BA" },
];

import ASSETS from "./assets.generated.json";

export const ICON_FILES = ASSETS.iconFiles ?? [];

export const DEFAULT_SELECTED = ["Grace", "Koleda", "Lycaon", "Nekomata", "Rina", "Soldier 11"];
let characterWEnginesMapping = {};

export function setCharacterWEnginesMapping(mapping) {
  if (!mapping || typeof mapping !== "object") {
    characterWEnginesMapping = {};
    return;
  }
  characterWEnginesMapping = { ...mapping };
}

export function getNameFromFile(filename) {
  const lastDot = filename.lastIndexOf(".");
  return lastDot >= 0 ? filename.slice(0, lastDot) : filename;
}

export const AVAILABLE_CHARACTERS = ICON_FILES.map((file) => {
  const name = getNameFromFile(file);
  return { name, image: `/icon/${encodeURIComponent(file)}` };
});

/** Viền/glow OBS limited: A = tím, S = vàng. Mặc định S nếu không khai báo. */
const OBS_CHARACTER_RANK = {
  Piper: "A",
  Lucia: "A",
};

export function getObsCharacterRank(characterName) {
  return OBS_CHARACTER_RANK[characterName] === "A" ? "A" : "S";
}

export function getDefaultScores() {
  const o = {
    win: 0,
    lose: 0,
    noDoi: 0,
    noBa: 0,
    standardHistory: [],
    limitedHistory: [],
  };
  DEFAULT_SELECTED.forEach((name) => { o[name] = 0; });
  return o;
}

/** File W-Engine trong public/w-engine/ — tên = tên file (bỏ đuôi), có ảnh */
export const W_ENGINE_FILES = ASSETS.wEngineFiles ?? [];

/** id/label từ tên file (không extension); label thay _ bằng space */
function getWEngineLabelFromFile(filename) {
  const base = getNameFromFile(filename);
  return base.replace(/_/g, " ");
}

export const W_ENGINES = [
  { id: "", label: "—", image: null },
  ...W_ENGINE_FILES.map((file) => {
    const id = getNameFromFile(file);
    return {
      id,
      label: getWEngineLabelFromFile(file),
      image: `/w-engine/${encodeURIComponent(file)}`,
    };
  }),
];

export function getWEngineById(id) {
  if (!id) return null;
  return W_ENGINES.find((w) => w.id === id) ?? null;
}

/**
 * Giá trị mapping từ MongoDB có thể là "id" (tên file bỏ extension)
 * hoặc "label" (đã thay `_` -> space).
 * Hàm này resolve về đúng `id` để code làm việc nhất quán.
 */
export function getWEngineIdFromSettingValue(value) {
  if (!value) return "";

  // 1) Try direct id match
  if (getWEngineById(value)) return value;

  // 2) Try label match (common case: `_` -> space)
  const normalized = String(value).replace(/_/g, " ").trim();
  const byLabel = W_ENGINES.find((w) => w.label && w.label === normalized);
  if (byLabel?.id) return byLabel.id;

  // 3) Fallback case-insensitive label match
  const byLabelCi = W_ENGINES.find((w) => w.label && w.label.toLowerCase() === normalized.toLowerCase());
  if (byLabelCi?.id) return byLabelCi.id;

  return "";
}

export function getDefaultWEngineIdForCharacter(characterName) {
  const mapping = characterWEnginesMapping;
  if (Object.prototype.hasOwnProperty.call(mapping, characterName)) {
    const predefinedValue = mapping[characterName];
    // Explicit empty string => no W-Engine
    if (predefinedValue === "") return "";

    const resolvedId = getWEngineIdFromSettingValue(predefinedValue);
    if (resolvedId) return resolvedId;
  }
  // No fallback auto-assignment: only trust mapping from MongoDB.
  return "";
}

/**
 * Lấy W-Engine ID đã có trong mapping runtime (MongoDB) cho nhân vật.
 * Nếu nhân vật không có mapping (hoặc mapping rỗng/không hợp lệ) -> "".
 */
export function getPredefinedWEngineIdForCharacter(characterName) {
  const predefinedValue = characterWEnginesMapping?.[characterName];
  const resolvedId = getWEngineIdFromSettingValue(predefinedValue);
  if (resolvedId) return resolvedId;
  return "";
}

export function getDefaultWEngineForCharacter(characterName) {
  return getWEngineById(getDefaultWEngineIdForCharacter(characterName));
}
