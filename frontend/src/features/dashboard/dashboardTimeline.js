import { translate } from "../../shared/i18n/language.js";
import { normalizeGameId } from "@/shared/lib/games/registry.js";

const STORAGE_PREFIX = "cc:dashboard-timeline";
const MAX_ACTIONS = 160;
const GROUP_WINDOW_MS = 900;

export function scopeStorageKey(scope) {
  const owner = String(scope?.owner || "local").trim().toLowerCase() || "local";
  const game = normalizeGameId(scope?.gameId || scope?.game || "zzz");
  return `${STORAGE_PREFIX}:${encodeURIComponent(owner)}:${game}`;
}

function sanitizeScores(value) {
  const source = value && typeof value === "object" ? value : {};
  const result = {};
  for (const [key, raw] of Object.entries(source)) {
    if (["standardHistory", "limitedHistory"].includes(key)) continue;
    const numeric = Number(raw);
    if (!Number.isFinite(numeric)) continue;
    result[String(key)] = Math.trunc(numeric);
  }
  return result;
}

function sanitizeAction(value) {
  if (!value || typeof value !== "object") return null;
  const before = sanitizeScores(value.before);
  const after = sanitizeScores(value.after);
  const id = String(value.id || "").trim();
  if (!id || JSON.stringify(before) === JSON.stringify(after)) return null;
  const timestamp = new Date(value.ts || Date.now());
  return {
    id,
    ts: Number.isNaN(timestamp.getTime()) ? new Date().toISOString() : timestamp.toISOString(),
    type: String(value.type || "change").slice(0, 40),
    label: String(value.label || translate("Thay đổi bộ đếm")).slice(0, 160),
    groupKey: value.groupKey ? String(value.groupKey).slice(0, 180) : null,
    repeatCount: Math.max(1, Math.trunc(Number(value.repeatCount || 1))),
    before,
    after,
    meta: value.meta && typeof value.meta === "object" ? value.meta : {},
  };
}

function sanitizeTimeline(value) {
  const source = value && typeof value === "object" ? value : {};
  return {
    version: 1,
    past: (Array.isArray(source.past) ? source.past : []).map(sanitizeAction).filter(Boolean).slice(-MAX_ACTIONS),
    future: (Array.isArray(source.future) ? source.future : []).map(sanitizeAction).filter(Boolean).slice(-MAX_ACTIONS),
  };
}

function makeActionId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `hist_${crypto.randomUUID().replaceAll("-", "")}`;
  }
  return `hist_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function writeTimeline(scope, timeline) {
  const normalized = sanitizeTimeline(timeline);
  if (typeof localStorage !== "undefined") {
    try {
      localStorage.setItem(scopeStorageKey(scope), JSON.stringify(normalized));
    } catch {
      // Timeline remains usable in memory when storage is unavailable.
    }
  }
  return normalized;
}

export function readDashboardTimeline(scope) {
  if (typeof localStorage === "undefined") return sanitizeTimeline(null);
  try {
    const raw = localStorage.getItem(scopeStorageKey(scope));
    return sanitizeTimeline(raw ? JSON.parse(raw) : null);
  } catch {
    return sanitizeTimeline(null);
  }
}

export function recordDashboardAction(scope, timeline, input) {
  const before = sanitizeScores(input?.before);
  const after = sanitizeScores(input?.after);
  if (JSON.stringify(before) === JSON.stringify(after)) return writeTimeline(scope, timeline);

  const current = sanitizeTimeline(timeline);
  const now = new Date(input?.ts || Date.now());
  const action = sanitizeAction({
    id: input?.id || makeActionId(),
    ts: Number.isNaN(now.getTime()) ? new Date().toISOString() : now.toISOString(),
    type: input?.type,
    label: input?.label,
    groupKey: input?.groupKey,
    repeatCount: 1,
    before,
    after,
    meta: input?.meta,
  });

  const past = [...current.past];
  const previous = past.at(-1);
  const previousTime = previous ? new Date(previous.ts).getTime() : 0;
  const actionTime = new Date(action.ts).getTime();
  const canGroup = Boolean(
    action.groupKey
    && previous?.groupKey === action.groupKey
    && previous.type === action.type
    && previous.after[action.meta.key] === action.before[action.meta.key]
    && actionTime - previousTime >= 0
    && actionTime - previousTime <= GROUP_WINDOW_MS,
  );

  if (canGroup) {
    const groupedKey = action.meta?.key;
    past[past.length - 1] = {
      ...previous,
      ts: action.ts,
      label: groupedKey
        ? `${groupedKey}: ${Number(previous.before[groupedKey] ?? 0)} → ${Number(action.after[groupedKey] ?? 0)}`
        : previous.label,
      after: action.after,
      repeatCount: previous.repeatCount + 1,
      meta: { ...previous.meta, ...action.meta },
    };
  } else {
    past.push(action);
  }

  return writeTimeline(scope, { version: 1, past: past.slice(-MAX_ACTIONS), future: [] });
}

export function undoDashboardTimeline(scope, timeline, replayed) {
  const current = sanitizeTimeline(timeline);
  const action = current.past.at(-1);
  if (!action) return { timeline: current, action: null, scores: null };
  const next = writeTimeline(scope, {
    version: 1,
    past: current.past.slice(0, -1),
    future: [...current.future, { ...action, ...replayed }].slice(-MAX_ACTIONS),
  });
  return { timeline: next, action, scores: action.before };
}

export function redoDashboardTimeline(scope, timeline, replayed) {
  const current = sanitizeTimeline(timeline);
  const action = current.future.at(-1);
  if (!action) return { timeline: current, action: null, scores: null };
  const next = writeTimeline(scope, {
    version: 1,
    past: [...current.past, { ...action, ...replayed }].slice(-MAX_ACTIONS),
    future: current.future.slice(0, -1),
  });
  return { timeline: next, action, scores: action.after };
}

export function clearDashboardTimeline(scope) {
  const empty = sanitizeTimeline(null);
  if (typeof localStorage !== "undefined") {
    try {
      localStorage.removeItem(scopeStorageKey(scope));
    } catch {
      // Ignore unavailable storage.
    }
  }
  return empty;
}

