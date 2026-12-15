import { diffCustomCounters, isCustomKey } from "../../../../shared/counters/customCounters.js";
import { translate } from "../../shared/i18n/language.js";
import { applyScoreDelta } from "../../shared/lib/scoreUtils.js";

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

const batchPrefix = (scope) => `${storageKey(scope)}:batch:`;
const batchIndexPrefix = (scope) => `${storageKey(scope)}:index:`;
const batchIndexKey = (scope, clientMutationId) => `${batchIndexPrefix(scope)}${encodeURIComponent(clientMutationId)}`;
const itemPrefix = (scope) => `${storageKey(scope)}:item:`;
const itemKey = (scope, clientMutationId) => `${itemPrefix(scope)}${encodeURIComponent(clientMutationId)}`;
const ackPrefix = (scope) => `${storageKey(scope)}:ack:`;
let lastBatchTime = 0;
const tabNonce = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;

function storageKeys(prefix) {
  // Take a stable key snapshot. Iterating by numeric index while another tab
  // removes a batch shifts Storage's indices and can skip entries mid-scan.
  return Object.keys(localStorage).filter((key) => key.startsWith(prefix)).sort();
}

function batchId() {
  lastBatchTime = Math.max(Date.now(), lastBatchTime + 1);
  const unique = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
  return `${String(lastBatchTime).padStart(16, "0")}-${tabNonce}-${unique}`;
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
    const legacy = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(legacy)) throw new Error("invalid saved counter queue");
    const entries = legacy.map((item, index) => ({ item: sanitizeQueueItem(item), order: `0:${String(index).padStart(10, "0")}` }));
    for (const key of storageKeys(itemPrefix(scope))) {
      const rawItem = localStorage.getItem(key);
      if (rawItem === null) continue;
      const entry = JSON.parse(rawItem);
      entries.push({ item: sanitizeQueueItem(entry?.item), order: String(entry?.order ?? key) });
    }
    for (const key of storageKeys(batchPrefix(scope))) {
      const rawBatch = localStorage.getItem(key);
      if (rawBatch === null) continue; // Another tab may have finished this batch.
      const batch = JSON.parse(rawBatch);
      if (!Array.isArray(batch)) throw new Error("invalid saved counter batch");
      batch.forEach((item, index) => entries.push({ item: sanitizeQueueItem(item), order: `${key.slice(batchPrefix(scope).length)}:${String(index).padStart(10, "0")}` }));
    }
    const seen = new Map();
    for (const { item, order } of entries) {
      if (!item) throw new Error("invalid pending mutation");
      if (localStorage.getItem(`${ackPrefix(scope)}${encodeURIComponent(item.clientMutationId)}`) !== null) continue;
      const old = seen.get(item.clientMutationId);
      if (old && (old.item.key !== item.key || old.item.delta !== item.delta)) throw new Error("conflicting pending mutation IDs");
      if (!old) seen.set(item.clientMutationId, { item, order });
    }
    return [...seen.values()].sort((a, b) => a.order.localeCompare(b.order)).map(({ item }) => ({ ...item, attempts: item.attempts }));
  } catch { throw new Error(translate("Không thể đọc hàng đợi thay đổi trên thiết bị.")); }
}

export function writeCounterMutationQueue(scope, queue) {
  const sanitized = Array.isArray(queue)
    ? queue.map(sanitizeQueueItem).filter(Boolean)
    : [];
  if (typeof localStorage !== "undefined") {
    try {
      // Explicit replacement is reserved for maintenance/tests. Ordinary writes
      // use per-mutation keys and never replace another tab's queue.
      for (const key of [...storageKeys(batchPrefix(scope)), ...storageKeys(batchIndexPrefix(scope)), ...storageKeys(itemPrefix(scope)), ...storageKeys(ackPrefix(scope))]) localStorage.removeItem(key);
      localStorage.removeItem(storageKey(scope));
      if (sanitized.length > 0) {
        const order = batchId();
        sanitized.forEach((item, index) => {
          localStorage.setItem(itemKey(scope, item.clientMutationId), JSON.stringify({ item, order: `${order}:${String(index).padStart(10, "0")}` }));
        });
      }
    } catch { throw new Error(translate("Không thể lưu hàng đợi thay đổi trên thiết bị.")); }
  }
  emitQueueChanged(scope, sanitized);
  return sanitized;
}

export function createMutationId() {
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
  if (typeof localStorage === "undefined") throw new Error(translate("Không thể lưu hàng đợi thay đổi trên thiết bị."));
  try {
    const order = batchId();
    if (additions.length === 1) {
      const item = additions[0];
      localStorage.setItem(itemKey(scope, item.clientMutationId), JSON.stringify({ item, order: `${order}:0000000000` }));
    } else {
      // A single storage write makes a multi-counter change all-or-nothing.
      localStorage.setItem(`${batchPrefix(scope)}${order}`, JSON.stringify(additions));
    }
  }
  catch { throw new Error(translate("Không thể lưu hàng đợi thay đổi trên thiết bị.")); }
  emitQueueChanged(scope, additions);
  return additions;
}

export function removeCounterMutation(scope, clientMutationId) {
  if (typeof localStorage === "undefined") throw new Error(translate("Không thể lưu trạng thái đồng bộ trên thiết bị."));
  try {
    const pendingItemKey = itemKey(scope, clientMutationId);
    if (localStorage.getItem(pendingItemKey) !== null) {
      // New entries have their own storage key, so concurrent tabs can remove
      // their acknowledgements independently without scanning or rewriting a
      // shared batch.
      localStorage.removeItem(pendingItemKey);
      const queue = readCounterMutationQueue(scope);
      emitQueueChanged(scope, queue);
      return queue;
    }
    const marker = `${ackPrefix(scope)}${encodeURIComponent(clientMutationId)}`;
    localStorage.setItem(marker, "1");
    const indexKey = batchIndexKey(scope, clientMutationId);
    const indexedBatchKey = localStorage.getItem(indexKey);
    if (indexedBatchKey) {
      const batch = JSON.parse(localStorage.getItem(indexedBatchKey) || "null");
      if (Array.isArray(batch) && batch.every((item) => localStorage.getItem(`${ackPrefix(scope)}${encodeURIComponent(item.clientMutationId)}`) !== null)) {
        // Delete the immutable batch before clearing its queue markers. A
        // second tab can safely observe either the complete batch or no batch.
        localStorage.removeItem(indexedBatchKey);
        for (const item of batch) {
          localStorage.removeItem(batchIndexKey(scope, item.clientMutationId));
          localStorage.removeItem(`${ackPrefix(scope)}${encodeURIComponent(item.clientMutationId)}`);
        }
      } else if (!Array.isArray(batch)) {
        localStorage.removeItem(indexKey);
        localStorage.removeItem(marker);
      }
      else if (localStorage.getItem(indexedBatchKey) === null) {
        // Another tab already removed this batch after its last entry.
        localStorage.removeItem(indexKey);
        localStorage.removeItem(marker);
      }
    } else {
      // Old queues do not have per-mutation batch pointers. Keep their
      // acknowledgement markers so a concurrent legacy cleanup cannot revive
      // a mutation whose batch key was skipped during enumeration.
      for (const key of storageKeys(batchPrefix(scope))) {
        const batch = JSON.parse(localStorage.getItem(key) || "null");
        if (Array.isArray(batch) && batch.every((item) => localStorage.getItem(`${ackPrefix(scope)}${encodeURIComponent(item.clientMutationId)}`) !== null)) {
          localStorage.removeItem(key);
          for (const item of batch) localStorage.removeItem(`${ackPrefix(scope)}${encodeURIComponent(item.clientMutationId)}`);
        }
      }
    }
  } catch { throw new Error(translate("Không thể lưu trạng thái đồng bộ trên thiết bị.")); }
  const queue = readCounterMutationQueue(scope);
  emitQueueChanged(scope, queue);
  return queue;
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
  const mutations = diffCustomCounters(before,after);
  for (const key of keys) {
    if (ignored.has(key) || isCustomKey(key)) continue;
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
    if (event.key === storageKey(scope) || event.key?.startsWith(batchPrefix(scope)) || event.key?.startsWith(itemPrefix(scope)) || event.key?.startsWith(batchIndexPrefix(scope)) || event.key?.startsWith(ackPrefix(scope))) listener("storage");
  };
  window.addEventListener(QUEUE_CHANGED_EVENT, onQueueChanged);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(QUEUE_CHANGED_EVENT, onQueueChanged);
    window.removeEventListener("storage", onStorage);
  };
}
