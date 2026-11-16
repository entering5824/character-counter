import { applyScoreDelta } from "@/shared/lib/scoreUtils.js";

const STORAGE_PREFIX = "cc:counter-mutations";
const QUEUE_CHANGED_EVENT = "cc:counter-mutation-queue-changed";

function normalizeScope(scope) {
  return {
    owner: String(scope?.owner ?? "").trim().toLowerCase(),
    game: String(scope?.game ?? "zzz").trim().toLowerCase() || "zzz",
  };
}

export function getCounterMutationScopeKey(scope) {
  const normalized = normalizeScope(scope);
  return `${normalized.owner}:${normalized.game}`;
}

function storageKey(scope) {
  const normalized = normalizeScope(scope);
  return `${STORAGE_PREFIX}:${encodeURIComponent(normalized.owner || "anonymous")}:${encodeURIComponent(normalized.game)}`;
}

function sanitizeQueueItem(item) {
  const key = String(item?.key ?? "").trim();
  const delta = Math.trunc(Number(item?.delta));
  const clientMutationId = String(item?.clientMutationId ?? item?.id ?? "").trim();
  if (!key || !clientMutationId || !Number.isFinite(delta) || delta === 0) return null;
  return {
    clientMutationId,
    key,
    delta,
    createdAt: String(item?.createdAt ?? new Date().toISOString()),
    attempts: Math.max(0, Math.trunc(Number(item?.attempts ?? 0))),
  };
}

function emitQueueChanged(scope, queue) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(QUEUE_CHANGED_EVENT, {
    detail: { scopeKey: getCounterMutationScopeKey(scope), pending: queue.length },
  }));
}

export function readCounterMutationQueue(scope) {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(storageKey(scope));
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.map(sanitizeQueueItem).filter(Boolean);
  } catch {
    return [];
  }
}

export function writeCounterMutationQueue(scope, queue) {
  const sanitized = Array.isArray(queue)
    ? queue.map(sanitizeQueueItem).filter(Boolean)
    : [];
  if (typeof localStorage !== "undefined") {
    try {
      if (sanitized.length > 0) localStorage.setItem(storageKey(scope), JSON.stringify(sanitized));
      else localStorage.removeItem(storageKey(scope));
    } catch {
      // The optimistic state remains usable even when storage is unavailable.
    }
  }
  emitQueueChanged(scope, sanitized);
  return sanitized;
}

function createMutationId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `ctr_${crypto.randomUUID().replaceAll("-", "")}`;
  }
  return `ctr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

export function enqueueCounterMutations(scope, mutations) {
  const additions = (Array.isArray(mutations) ? mutations : [])
    .map((mutation) => sanitizeQueueItem({
      ...mutation,
      clientMutationId: mutation?.clientMutationId || createMutationId(),
      createdAt: mutation?.createdAt || new Date().toISOString(),
      attempts: 0,
    }))
    .filter(Boolean);
  if (additions.length === 0) return readCounterMutationQueue(scope);
  return writeCounterMutationQueue(scope, [...readCounterMutationQueue(scope), ...additions]);
}

export function removeCounterMutation(scope, clientMutationId) {
  return writeCounterMutationQueue(
    scope,
    readCounterMutationQueue(scope).filter((item) => item.clientMutationId !== clientMutationId),
  );
}

export function markCounterMutationAttempt(scope, clientMutationId) {
  return writeCounterMutationQueue(
    scope,
    readCounterMutationQueue(scope).map((item) => (
      item.clientMutationId === clientMutationId
        ? { ...item, attempts: item.attempts + 1 }
        : item
    )),
  );
}

export function rebaseScoresWithPendingMutations(gameId, scores, queue) {
  return (Array.isArray(queue) ? queue : []).reduce(
    (current, mutation) => applyScoreDelta(gameId, current, mutation.key, mutation.delta),
    scores,
  );
}

export function diffScoreMutations(previous, next) {
  const before = previous && typeof previous === "object" ? previous : {};
  const after = next && typeof next === "object" ? next : {};
  const ignored = new Set(["standardHistory", "limitedHistory"]);
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  const mutations = [];
  for (const key of keys) {
    if (ignored.has(key)) continue;
    const previousValue = Number(before[key] ?? 0);
    const nextValue = Number(after[key] ?? 0);
    if (!Number.isFinite(previousValue) || !Number.isFinite(nextValue)) continue;
    const delta = Math.trunc(nextValue) - Math.trunc(previousValue);
    if (delta !== 0) mutations.push({ key, delta });
  }
  return mutations;
}

export function subscribeCounterMutationQueue(scope, listener) {
  if (typeof window === "undefined") return () => {};
  const scopeKey = getCounterMutationScopeKey(scope);
  const onQueueChanged = (event) => {
    if (event.detail?.scopeKey === scopeKey) listener("changed");
  };
  const onStorage = (event) => {
    if (event.key === storageKey(scope)) listener("changed");
  };
  window.addEventListener(QUEUE_CHANGED_EVENT, onQueueChanged);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(QUEUE_CHANGED_EVENT, onQueueChanged);
    window.removeEventListener("storage", onStorage);
  };
}
