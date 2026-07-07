import { normalizeGameId } from "../src/lib/games/registry.js";
import { normalizeObsPreset } from "../src/lib/obsPresets.js";
import { summarizeStreamSession } from "../src/lib/localFeatures.js";

export const MAX_PRESETS_PER_SCOPE = 80;
export const MAX_STREAM_SESSIONS_PER_SCOPE = 240;
export const MAX_MARKETPLACE_PRESETS = 120;

function cleanText(value, maxLength = 160) {
  return String(value ?? "").trim().slice(0, maxLength);
}

export function sanitizeScopeForPersistence(scope = {}) {
  return {
    owner: cleanText(scope.owner, 80) || "local",
    game: normalizeGameId(scope.game || scope.gameId || "zzz"),
  };
}

export function makePublicId(prefix = "item") {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

export function sanitizeObsPresetForServer(input = {}) {
  const normalized = normalizeObsPreset(input);
  return {
    ...normalized,
    id: cleanText(normalized.id || input.id, 96) || makePublicId("preset"),
    name: cleanText(normalized.name, 64) || "Preset OBS",
    title: cleanText(normalized.title, 40) || "PULL TRACKER",
    credit: cleanText(normalized.credit, 40),
    description: cleanText(input.description, 220),
    author: cleanText(input.author, 80),
    tags: Array.isArray(normalized.tags)
      ? normalized.tags.map((tag) => cleanText(tag, 24)).filter(Boolean).slice(0, 8)
      : [],
  };
}

export function sanitizeMarketplacePreset(input = {}, fallbackAuthor = "") {
  const preset = sanitizeObsPresetForServer(input);
  const allowedStatuses = new Set(["draft", "pending", "published", "rejected", "archived"]);
  const status = allowedStatuses.has(input.status) ? input.status : "pending";
  return {
    ...preset,
    id: cleanText(input.id || preset.id, 96) || makePublicId("market"),
    author: cleanText(input.author || fallbackAuthor, 80),
    status,
    version: Math.max(1, Math.min(999, Number.parseInt(String(input.version ?? 1), 10) || 1)),
    reviewNote: cleanText(input.reviewNote, 400),
    reviewedBy: cleanText(input.reviewedBy, 80),
    reviewedAt: cleanText(input.reviewedAt, 40),
  };
}

export function sanitizeMarketplaceReview(input = {}, reviewer = "") {
  const status = input.status === "published" ? "published" : input.status === "rejected" ? "rejected" : input.status === "archived" ? "archived" : "pending";
  return {
    status,
    reviewNote: cleanText(input.reviewNote, 400),
    reviewedBy: cleanText(reviewer, 80),
    reviewedAt: new Date().toISOString(),
  };
}

export function sanitizeStreamSessionForServer(input = {}, currentScores = {}) {
  const startedAt = cleanText(input.startedAt, 40) || new Date().toISOString();
  const endedAt = cleanText(input.endedAt, 40);
  const startScores = input.startScores && typeof input.startScores === "object" ? input.startScores : {};
  const endScores = input.endScores && typeof input.endScores === "object" ? input.endScores : currentScores;
  const base = {
    id: cleanText(input.id, 96) || makePublicId("session"),
    title: cleanText(input.title, 80) || "Phiên live",
    startedAt,
    endedAt,
    startScores,
    endScores,
    note: cleanText(input.note, 500),
  };
  return {
    ...base,
    summary: input.summary && typeof input.summary === "object"
      ? input.summary
      : summarizeStreamSession(base, endScores),
  };
}

export function sanitizeModerationPatch(input = {}) {
  const status = input.status === "suspended" ? "suspended" : input.status === "limited" ? "limited" : "active";
  return {
    status,
    moderationNote: cleanText(input.moderationNote, 500),
    reasonCode: cleanText(input.reasonCode, 80),
  };
}
