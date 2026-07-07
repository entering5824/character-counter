import { useSyncExternalStore } from "react";

const WRITE_PHASE = "saving";
const READ_PHASE = "loading";
const IDLE_PHASE = "idle";
const SAVED_PHASE = "saved";
const LOADED_PHASE = "loaded";
const OFFLINE_PHASE = "offline";
const ERROR_PHASE = "error";

let sequence = 0;
const listeners = new Set();
const activeReads = new Set();
const activeWrites = new Set();

let snapshot = Object.freeze({
  phase: IDLE_PHASE,
  pendingWrites: 0,
  activeReads: 0,
  lastSavedAt: null,
  lastLoadedAt: null,
  lastError: null,
  lastErrorAt: null,
  offline: false,
  updatedAt: null,
});

function nowIso() {
  return new Date().toISOString();
}

function emit(nextPartial = {}) {
  const next = {
    ...snapshot,
    ...nextPartial,
    pendingWrites: activeWrites.size,
    activeReads: activeReads.size,
  };

  if (next.pendingWrites > 0) next.phase = WRITE_PHASE;
  else if (next.activeReads > 0) next.phase = READ_PHASE;
  else if (next.lastError && next.offline) next.phase = OFFLINE_PHASE;
  else if (next.lastError) next.phase = ERROR_PHASE;
  else if (next.lastSavedAt) next.phase = SAVED_PHASE;
  else if (next.lastLoadedAt) next.phase = LOADED_PHASE;
  else next.phase = IDLE_PHASE;

  snapshot = Object.freeze(next);
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function classifySyncError(error) {
  const status = Number(error?.status ?? 0);
  const message = String(error?.message || "Không thể đồng bộ dữ liệu.");
  const isBrowserOffline = typeof navigator !== "undefined" && navigator.onLine === false;
  const offline = isBrowserOffline || error?.name === "AbortError" || status === 0 || status >= 500;

  return {
    message,
    status: Number.isFinite(status) && status > 0 ? status : null,
    offline,
  };
}

export function beginSyncOperation(type = "write") {
  sequence += 1;
  const operation = { id: sequence, type: type === "read" ? "read" : "write" };

  if (operation.type === "read") activeReads.add(operation.id);
  else activeWrites.add(operation.id);

  emit({
    lastError: null,
    lastErrorAt: null,
    offline: false,
    updatedAt: nowIso(),
  });

  return operation;
}

export function completeSyncOperation(operation, error = null) {
  if (!operation?.id) return;

  if (operation.type === "read") activeReads.delete(operation.id);
  else activeWrites.delete(operation.id);

  const timestamp = nowIso();

  if (error) {
    const classified = classifySyncError(error);
    emit({
      lastError: classified,
      lastErrorAt: timestamp,
      offline: classified.offline,
      updatedAt: timestamp,
    });
    return;
  }

  emit({
    lastSavedAt: operation.type === "write" ? timestamp : snapshot.lastSavedAt,
    lastLoadedAt: operation.type === "read" ? timestamp : snapshot.lastLoadedAt,
    lastError: null,
    lastErrorAt: null,
    offline: false,
    updatedAt: timestamp,
  });
}

export function resetSyncStatus() {
  activeReads.clear();
  activeWrites.clear();
  emit({
    lastSavedAt: null,
    lastLoadedAt: null,
    lastError: null,
    lastErrorAt: null,
    offline: false,
    updatedAt: nowIso(),
  });
}

export function getSyncStatusSnapshot() {
  return snapshot;
}

export function useSyncStatus() {
  return useSyncExternalStore(subscribe, getSyncStatusSnapshot, getSyncStatusSnapshot);
}
