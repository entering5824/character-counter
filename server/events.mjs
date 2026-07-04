export const EVENT_TYPES = Object.freeze([
  "login",
  "score_delta",
  "settings_change",
  "obs_view",
]);

const EVENT_TYPE_SET = new Set(EVENT_TYPES);
const SCORE_HISTORY_KEYS = new Set(["standardHistory", "limitedHistory"]);
export const OBS_VIEW_THROTTLE_MS = 5 * 60 * 1000;

function normalizeScopePart(value, fallback) {
  const normalized = String(value ?? "").trim();
  return normalized || fallback;
}

export function createEventLogger(eventsCollection) {
  return function logEvent(scope, type, meta = {}) {
    if (!EVENT_TYPE_SET.has(type)) {
      console.error(`[events] refusing unknown event type: ${String(type)}`);
      return;
    }

    const document = {
      ts: new Date(),
      owner: normalizeScopePart(scope?.owner, "anonymous"),
      poolId: normalizeScopePart(scope?.poolId, "default"),
      game: normalizeScopePart(scope?.game, "zzz"),
      type,
      meta: meta && typeof meta === "object" && !Array.isArray(meta) ? { ...meta } : {},
    };

    // Deliberately detached from the request lifecycle: event failures must
    // never delay or fail the primary response.
    void Promise.resolve()
      .then(() => eventsCollection.insertOne(document))
      .catch((error) => {
        console.error(`[events] failed to insert ${type}`, error);
      });
  };
}

function toFiniteNumber(value) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

export function getScoreDeltas(previousScores, nextScores) {
  const previous = previousScores && typeof previousScores === "object" ? previousScores : {};
  const next = nextScores && typeof nextScores === "object" ? nextScores : {};
  const keys = new Set([...Object.keys(previous), ...Object.keys(next)]);
  const deltas = [];

  for (const key of keys) {
    if (SCORE_HISTORY_KEYS.has(key)) continue;
    const delta = toFiniteNumber(next[key]) - toFiniteNumber(previous[key]);
    if (delta !== 0) deltas.push({ key, delta });
  }
  return deltas;
}

export function haveSameSelection(previous, next) {
  if (!Array.isArray(previous) || !Array.isArray(next)) return false;
  return previous.length === next.length && previous.every((value, index) => value === next[index]);
}

export function createObsViewLogger(logEvent, options = {}) {
  const windowMs = options.windowMs ?? OBS_VIEW_THROTTLE_MS;
  const now = options.now ?? Date.now;
  const lastLoggedByOwner = new Map();

  return function logObsView(scope) {
    const owner = normalizeScopePart(scope?.owner, "anonymous").toLowerCase();
    const currentTime = now();
    const previousTime = lastLoggedByOwner.get(owner);
    if (previousTime != null && currentTime - previousTime < windowMs) return false;

    lastLoggedByOwner.set(owner, currentTime);
    logEvent(scope, "obs_view", {});
    return true;
  };
}
