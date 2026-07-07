import { normalizeGameId } from "./games/registry.js";

const PREFIX = "cc:";
const MAX_HISTORY = 160;
const MAX_PRESETS = 40;
const MAX_SESSIONS = 80;
const VALID_DENSITIES = new Set(["compact", "comfortable", "spacious"]);

function key(scope, name) {
  const owner = String(scope?.owner || "local").trim() || "local";
  const gameId = normalizeGameId(scope?.gameId || scope?.game || "zzz");
  return `${PREFIX}${name}:${owner}:${gameId}`;
}

function safeParseJson(raw, fallback) {
  try {
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function readJson(storageKey, fallback) {
  return safeParseJson(localStorage.getItem(storageKey), fallback);
}

function writeJson(storageKey, value) {
  localStorage.setItem(storageKey, JSON.stringify(value));
}

function makeId(prefix = "item") {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function sanitizeArray(value) {
  return Array.isArray(value) ? value : [];
}

export function readPullHistory(scope) {
  return sanitizeArray(readJson(key(scope, "pullHistory"), [])).slice(0, MAX_HISTORY);
}

export function pushPullHistory(scope, entry) {
  const storageKey = key(scope, "pullHistory");
  const current = readPullHistory(scope);
  const next = [
    {
      id: entry?.id || makeId("history"),
      ts: entry?.ts || new Date().toISOString(),
      type: String(entry?.type || "note"),
      ...entry,
    },
    ...current,
  ].slice(0, MAX_HISTORY);
  writeJson(storageKey, next);
  return next;
}

export function replacePullHistory(scope, entries) {
  const next = sanitizeArray(entries).slice(0, MAX_HISTORY).map((entry) => ({
    id: entry?.id || makeId("history"),
    ts: entry?.ts || new Date().toISOString(),
    type: String(entry?.type || "note"),
    ...entry,
  }));
  writeJson(key(scope, "pullHistory"), next);
  return next;
}

export function clearPullHistory(scope) {
  writeJson(key(scope, "pullHistory"), []);
}

export function readObsPresets(scope) {
  return sanitizeArray(readJson(key(scope, "obsPresets"), [])).slice(0, MAX_PRESETS);
}

export function saveObsPreset(scope, preset) {
  const storageKey = key(scope, "obsPresets");
  const current = readObsPresets(scope);
  const id = preset.id || makeId("preset");
  const nextPreset = {
    ...preset,
    id,
    updatedAt: new Date().toISOString(),
    createdAt: preset.createdAt || new Date().toISOString(),
  };
  const next = [nextPreset, ...current.filter((item) => item.id !== id)].slice(0, MAX_PRESETS);
  writeJson(storageKey, next);
  return next;
}

export function replaceObsPresets(scope, presets) {
  const next = sanitizeArray(presets).slice(0, MAX_PRESETS);
  writeJson(key(scope, "obsPresets"), next);
  return next;
}

export function deleteObsPreset(scope, id) {
  const next = readObsPresets(scope).filter((item) => item.id !== id);
  writeJson(key(scope, "obsPresets"), next);
  return next;
}

export function readStreamSessions(scope) {
  return sanitizeArray(readJson(key(scope, "streamSessions"), [])).slice(0, MAX_SESSIONS);
}

export function saveStreamSession(scope, session) {
  const storageKey = key(scope, "streamSessions");
  const current = readStreamSessions(scope);
  const nextSession = {
    id: session.id || makeId("session"),
    ...session,
    updatedAt: new Date().toISOString(),
    createdAt: session.createdAt || new Date().toISOString(),
  };
  const next = [nextSession, ...current.filter((item) => item.id !== nextSession.id)].slice(0, MAX_SESSIONS);
  writeJson(storageKey, next);
  return next;
}

export function replaceStreamSessions(scope, sessions) {
  const next = sanitizeArray(sessions).slice(0, MAX_SESSIONS);
  writeJson(key(scope, "streamSessions"), next);
  return next;
}

export function summarizeStreamSession(session, endScores = {}) {
  const startScores = session?.startScores && typeof session.startScores === "object" ? session.startScores : {};
  const entries = new Set([...Object.keys(startScores), ...Object.keys(endScores || {})]);
  const deltas = {};
  for (const scoreKey of entries) {
    const before = Number(startScores[scoreKey] ?? 0);
    const after = Number(endScores?.[scoreKey] ?? 0);
    const delta = Number.isFinite(after - before) ? after - before : 0;
    if (delta !== 0) deltas[scoreKey] = delta;
  }
  const started = session?.startedAt ? new Date(session.startedAt) : null;
  const ended = session?.endedAt ? new Date(session.endedAt) : new Date();
  return {
    durationMs: started && !Number.isNaN(started.getTime()) ? Math.max(0, ended.getTime() - started.getTime()) : 0,
    deltas,
    totalDelta: Object.values(deltas).reduce((sum, value) => sum + Math.max(0, Number(value) || 0), 0),
    wins: Number(deltas.win ?? 0),
    loses: Number(deltas.lose ?? 0),
  };
}

export function readDashboardDensity(username) {
  const value = localStorage.getItem(`${PREFIX}density:${username || "local"}`) || "comfortable";
  return VALID_DENSITIES.has(value) ? value : "comfortable";
}

export function writeDashboardDensity(username, density) {
  localStorage.setItem(`${PREFIX}density:${username || "local"}`, VALID_DENSITIES.has(density) ? density : "comfortable");
}

export function exportCounterData(scope, payload) {
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    app: "character-counter",
    scope: {
      owner: scope?.owner || "local",
      gameId: normalizeGameId(scope?.gameId || scope?.game || "zzz"),
    },
    selected: sanitizeArray(payload?.selected),
    scores: payload?.scores && typeof payload.scores === "object" ? payload.scores : {},
    history: sanitizeArray(payload?.history),
    sessions: sanitizeArray(payload?.sessions),
    obsPresets: sanitizeArray(payload?.obsPresets),
  };
}

export function parseCounterImport(raw) {
  const parsed = safeParseJson(raw, null);
  if (!parsed || parsed.app !== "character-counter") {
    return { selected: [], scores: {}, history: [], sessions: [], obsPresets: [] };
  }
  return {
    selected: sanitizeArray(parsed.selected),
    scores: parsed.scores && typeof parsed.scores === "object" ? parsed.scores : {},
    history: sanitizeArray(parsed.history),
    sessions: sanitizeArray(parsed.sessions),
    obsPresets: sanitizeArray(parsed.obsPresets),
  };
}

