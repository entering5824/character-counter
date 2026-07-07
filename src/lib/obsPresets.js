export const OBS_MODES = Object.freeze(["wide", "compact", "sidebar", "mini"]);
export const OBS_THEMES = Object.freeze([
  { id: "cyber", label: "Cyber HUD", description: "Glow tím/xanh, hợp layout stream gacha." },
  { id: "minimal", label: "Minimal", description: "Ít hiệu ứng, dễ đọc, nhẹ cho OBS." },
  { id: "glass", label: "Glass", description: "Nền kính mờ, hợp overlay hiện đại." },
  { id: "gacha", label: "Gacha", description: "Nhấn mạnh target và trang bị, visual nổi hơn." },
]);

export const OBS_PRESET_MARKETPLACE = Object.freeze([
  { id: "wide-main", name: "Wide Main Bar", mode: "wide", theme: "cyber", scale: "1", gap: "1", stats: true, engines: true, animate: true, title: "PULL TRACKER", credit: "By Entering", tags: ["1080p", "main"] },
  { id: "compact-chat", name: "Compact Chat Side", mode: "compact", theme: "minimal", scale: "0.9", gap: "10", stats: true, engines: true, animate: false, title: "PULL", credit: "", tags: ["720p", "low-noise"] },
  { id: "vertical-sidebar", name: "Vertical Sidebar", mode: "sidebar", theme: "glass", scale: "1", gap: "12", stats: true, engines: true, animate: true, title: "TRACKER", credit: "", tags: ["vertical", "tiktok"] },
  { id: "mini-targets", name: "Mini Targets", mode: "mini", theme: "gacha", scale: "0.85", gap: "8", stats: false, engines: true, animate: true, title: "PULL", credit: "", tags: ["mini", "targets"] },
]);

const THEME_IDS = new Set(OBS_THEMES.map((theme) => theme.id));
const MODE_IDS = new Set(OBS_MODES);

function clampNumberString(value, fallback, min, max) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return String(fallback);
  return String(Math.min(max, Math.max(min, numeric)));
}

function cleanText(value, fallback, maxLength = 32) {
  const text = String(value ?? "").trim();
  return (text || fallback).slice(0, maxLength);
}

export function normalizeObsPreset(input = {}) {
  const now = new Date().toISOString();
  return {
    id: input.id || `preset-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    name: cleanText(input.name, "Preset OBS", 64),
    mode: MODE_IDS.has(input.mode) ? input.mode : "wide",
    theme: THEME_IDS.has(input.theme) ? input.theme : "cyber",
    scale: clampNumberString(input.scale, 1, 0.5, 2),
    gap: clampNumberString(input.gap, 1, 1, 140),
    stats: input.stats !== false && input.stats !== "0",
    engines: input.engines !== false && input.engines !== "0",
    animate: input.animate !== false && input.animate !== "0",
    title: cleanText(input.title, "PULL TRACKER", 40),
    credit: String(input.credit ?? "By Entering").trim().slice(0, 40),
    tags: Array.isArray(input.tags) ? input.tags.map((tag) => String(tag).slice(0, 24)).slice(0, 6) : [],
    createdAt: input.createdAt || now,
    updatedAt: now,
  };
}

export function validateObsPreset(input = {}) {
  const issues = [];
  if (!MODE_IDS.has(input.mode)) issues.push("Mode OBS không hợp lệ.");
  if (!THEME_IDS.has(input.theme)) issues.push("Theme OBS không hợp lệ.");
  const scale = Number(input.scale);
  if (!Number.isFinite(scale) || scale < 0.5 || scale > 2) issues.push("Scale phải nằm trong khoảng 0.5 đến 2.");
  const gap = Number(input.gap);
  if (!Number.isFinite(gap) || gap < 1 || gap > 140) issues.push("Gap phải nằm trong khoảng 1 đến 140px.");
  if (!String(input.name || "").trim()) issues.push("Tên preset không được rỗng.");
  return issues;
}

export function exportObsPresetPack(scope, presets) {
  return {
    version: 1,
    type: "character-counter.obs-preset-pack",
    exportedAt: new Date().toISOString(),
    scope,
    presets: presets.map(normalizeObsPreset),
  };
}

export function parseObsPresetPack(text) {
  const data = JSON.parse(text);
  if (!data || typeof data !== "object" || !Array.isArray(data.presets)) {
    throw new Error("File preset không hợp lệ.");
  }
  return data.presets.map(normalizeObsPreset);
}

export function mergeObsPresetLists(...lists) {
  const byId = new Map();
  for (const list of lists) {
    for (const item of Array.isArray(list) ? list : []) {
      const preset = normalizeObsPreset(item);
      byId.set(preset.id, { ...byId.get(preset.id), ...preset });
    }
  }
  return Array.from(byId.values()).sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
}

export function toMarketplacePreset(preset, author = "") {
  const normalized = normalizeObsPreset(preset);
  return {
    ...normalized,
    author: String(author || "").trim(),
    status: "pending",
    version: Number(preset?.version || 1),
    description: String(preset?.description || `${normalized.mode} · ${normalized.theme}`).slice(0, 220),
  };
}
