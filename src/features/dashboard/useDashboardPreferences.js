import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DEFAULT_DASHBOARD_PREFERENCES,
  getDashboardPreferenceFields,
  mergeDashboardPreferences,
  normalizeDashboardPreferences,
} from "./dashboardPreferences.js";
import { normalizeGameId } from "@/shared/lib/games/registry.js";

const SAVE_DELAY_MS = 250;
const STORAGE_PREFIX = "cc:preferences";

function storageKey(owner, gameId) {
  return `${STORAGE_PREFIX}:${String(owner || "local").trim() || "local"}:${normalizeGameId(gameId)}`;
}

function readEnvelope(owner, gameId) {
  if (typeof localStorage === "undefined") {
    return { preferences: DEFAULT_DASHBOARD_PREFERENCES, pendingPatch: {}, revision: 0 };
  }
  try {
    const raw = localStorage.getItem(storageKey(owner, gameId));
    const parsed = raw ? JSON.parse(raw) : null;
    return {
      preferences: normalizeDashboardPreferences(parsed?.preferences ?? parsed),
      pendingPatch: parsed?.pendingPatch && typeof parsed.pendingPatch === "object" ? parsed.pendingPatch : {},
      revision: Math.max(0, Math.trunc(Number(parsed?.revision ?? 0))),
    };
  } catch {
    return { preferences: DEFAULT_DASHBOARD_PREFERENCES, pendingPatch: {}, revision: 0 };
  }
}

function writeEnvelope(owner, gameId, envelope) {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(storageKey(owner, gameId), JSON.stringify({
      preferences: normalizeDashboardPreferences(envelope.preferences),
      pendingPatch: envelope.pendingPatch && typeof envelope.pendingPatch === "object" ? envelope.pendingPatch : {},
      revision: Math.max(0, Math.trunc(Number(envelope.revision ?? 0))),
      updatedAt: new Date().toISOString(),
    }));
  } catch {
    // Keep the in-memory preferences when storage is unavailable.
  }
}

function pickChangedFields(previous, next) {
  const patch = {};
  for (const field of getDashboardPreferenceFields()) {
    if (JSON.stringify(previous[field]) !== JSON.stringify(next[field])) patch[field] = next[field];
  }
  return patch;
}

export function useDashboardPreferences({ owner, gameId }) {
  const normalizedGameId = normalizeGameId(gameId);
  const scopeKey = `${String(owner || "local").toLowerCase()}:${normalizedGameId}`;
  const initial = useMemo(() => readEnvelope(owner, normalizedGameId), [owner, normalizedGameId]);
  const [preferences, setPreferences] = useState(initial.preferences);
  const preferencesRef = useRef(initial.preferences);
  const revisionRef = useRef(initial.revision);
  const pendingRef = useRef(initial.pendingPatch);
  const saveTimerRef = useRef(null);

  const persistCurrent = useCallback(() => {
    writeEnvelope(owner, normalizedGameId, {
      preferences: preferencesRef.current,
      pendingPatch: pendingRef.current,
      revision: revisionRef.current,
    });
  }, [normalizedGameId, owner]);

  useEffect(() => {
    const envelope = readEnvelope(owner, normalizedGameId);
    preferencesRef.current = envelope.preferences;
    revisionRef.current = envelope.revision;
    pendingRef.current = envelope.pendingPatch;
    const syncTimer = setTimeout(() => {
      setPreferences(envelope.preferences);
    }, 0);

    return () => {
      clearTimeout(syncTimer);
      clearTimeout(saveTimerRef.current);
    };
  }, [normalizedGameId, owner, scopeKey]);

  const flush = useCallback(() => {
    if (Object.keys(pendingRef.current).length === 0) return;
    revisionRef.current += 1;
    pendingRef.current = {};
    persistCurrent();
  }, [persistCurrent]);

  const updatePreferences = useCallback((nextValue) => {
    const current = preferencesRef.current;
    const resolved = typeof nextValue === "function" ? nextValue(current) : mergeDashboardPreferences(current, nextValue);
    const normalized = normalizeDashboardPreferences(resolved);
    const changed = pickChangedFields(current, normalized);
    if (Object.keys(changed).length === 0) return;
    preferencesRef.current = normalized;
    pendingRef.current = { ...pendingRef.current, ...changed };
    setPreferences(normalized);
    persistCurrent();
    clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(flush, SAVE_DELAY_MS);
  }, [flush, persistCurrent]);

  return {
    preferences,
    updatePreferences,
  };
}
