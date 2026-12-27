import {sourceReads} from "./sourceReads.js";
import { subscribeObsChanges } from "./obsStream.js";
import { useEffect, useEffectEvent, useState } from "react";
import { getDefaultScores, setCharacterEquipmentMapping } from "@/shared/lib/games/catalog.js";
import { normalizeScores, normalizeSelected } from "@/shared/lib/scoreUtils.js";
import { fetchState } from "@/shared/api/stateApi.js";
import { OBS_CONFIG } from "@/shared/config/obs.js";

// Scores are a flat dictionary of normalized values. Preserve identity on no-op polls.
function equalScores(previous, next) {
  const keys = Object.keys(next);
  return Object.keys(previous).length === keys.length && keys.every((key) =>
    Object.prototype.hasOwnProperty.call(previous, key) && Object.is(previous[key], next[key]));
}

function getObsRetryDelayMs(failureCount, hydrated) {
  if (hydrated) return Math.min(OBS_CONFIG.pollIntervalMs * 2, OBS_CONFIG.pollIntervalMs + failureCount * 1_250);
  return Math.min(OBS_CONFIG.pollIntervalMs * 2, 700 * (2 ** Math.min(failureCount, 3)));
}

export function useObsRemoteState(gameId, catalog, scope, refetch) {
  const [scores, setScores] = useState(() => normalizeScores(gameId, getDefaultScores(gameId)));
  const [selected, setSelected] = useState(() => normalizeSelected(gameId, catalog.defaultSelected));
  const [connectionState, setConnectionState] = useState("connecting");
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [lastSyncDurationMs, setLastSyncDurationMs] = useState(null);
  const [lastRecoveredAt, setLastRecoveredAt] = useState(null);
  const catalogKeys = useEffectEvent(() => new Set(catalog.availableCharacters.map(c => c.slug)));
  const catalogReady = catalog.availableCharacters.length > 0;
  const [equipmentRevision, setEquipmentRevision] = useState(0);

  useEffect(() => {
    let active = true;
    const reads=sourceReads(gameId,scope?.owner);
    let timer;
    let controller;
    let cancelRequest;
    let requestTimeout;
    let streaming = false;
    let pending = false;
    let hydrated = false;
    let failureCount = 0;
    let lastMappingKey;
    let poolRevision;
    let known = catalogKeys();
    const missing = new Set();
    // A new polling subscription must not expose the previous scope's freshness.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLastSyncedAt(null);
    setLastSyncDurationMs(null);
    setLastRecoveredAt(null);
    setConnectionState("connecting");

    const scheduleNextPoll = (delay) => {
      if (!active) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(poll, delay);
    };

    async function syncCatalog({ selected, poolRevision: revision }) {
      const unknown = selected.some(key => !known.has(key) && !missing.has(key));
      if ((poolRevision != null && revision !== poolRevision) || unknown) {
        const refreshed = await refetch(true);
        if (!active || !refreshed) return;
        known = new Set(refreshed.availableCharacters.map(c => c.slug));
        missing.clear();
        for (const key of selected) if (!known.has(key)) missing.add(key);
      }
      poolRevision = revision;
    }

    const poll = async () => {
      if (!active || !catalogReady) return;
      if (controller) { pending = true; return; }
      const requestController = new AbortController();
      controller = requestController;
      const requestStartedAt = performance.now();
      const signal = requestController.signal;
      try {
        const state = await Promise.race([
          new Promise((_, reject) => {
            cancelRequest = () => reject(new Error("OBS request cancelled"));
            requestTimeout = window.setTimeout(() => {
              reject(new Error("OBS request timed out"));
              requestController.abort();
            }, 10_000);
          }),
          Promise.resolve().then(() => {
            if (!active) throw new Error("OBS request cancelled");
            return reads.read(signal,()=>fetchState(gameId, "obs", scope, { signal }));
          }),
        ]);
        if (!active) return;
        const apiScores = state?.main?.scores;
        if (!apiScores || typeof apiScores !== "object" || Array.isArray(apiScores) || !Array.isArray(state?.main?.selected)) {
          throw new Error("Incomplete OBS state");
        }
        window.clearTimeout(requestTimeout);
        await syncCatalog(state.main);
        if (!active) return;
        const nextScores = normalizeScores(gameId, apiScores);
        delete nextScores.standardHistory;
        delete nextScores.limitedHistory;
        const nextSelected = normalizeSelected(gameId, state.main.selected);
        const mapping = state.main.characterEquipment ?? state.main.characterWEngines ?? {};
        // Normalize before publishing the snapshot; a failed mapping must not publish scores.
        const mappingKey = JSON.stringify(mapping, (_, value) => {
          if (!value || typeof value !== "object" || Array.isArray(value)) return value;
          return Object.fromEntries(Object.keys(value).sort().map((key) => [key, value[key]]));
        });
        setCharacterEquipmentMapping(gameId, mapping);
        if (mappingKey !== lastMappingKey) {
          lastMappingKey = mappingKey;
          setEquipmentRevision((previous) => previous + 1);
        }
        setScores((previous) => equalScores(previous, nextScores) ? previous : nextScores);
        setSelected((previous) => previous.length === nextSelected.length && previous.every((key, index) => key === nextSelected[index]) ? previous : nextSelected);
        hydrated = true;
        const syncedAt = Date.now();
        if (failureCount > 0) setLastRecoveredAt(syncedAt);
        failureCount = 0;
        setLastSyncedAt(syncedAt);
        setLastSyncDurationMs(Math.max(0, Math.round(performance.now() - requestStartedAt)));
        setConnectionState("live");
        // Reconcile even if a live stream silently misses an invalidation.
        scheduleNextPoll(streaming ? 10_000 : OBS_CONFIG.pollIntervalMs);
      } catch {
        if (!active) return;
        failureCount += 1;

        // A transient failure should feel like a reconnect, not an instant hard
        // failure. Once hydrated, keep the last valid values visible and only
        // degrade the chrome/freshness indicator.
        if (hydrated) setConnectionState("stale");
        else if (failureCount < 3) setConnectionState("retrying");
        else setConnectionState("offline");

        scheduleNextPoll(getObsRetryDelayMs(failureCount, hydrated));
      } finally {
        window.clearTimeout(requestTimeout);
        controller = null;
        cancelRequest = null;
        if (pending) { pending = false; scheduleNextPoll(0); }
      }
    };

    const unsubscribe = subscribeObsChanges(gameId, catalogReady && scope?.owner, () => {
      streaming = true;
      scheduleNextPoll(50);
    }, () => {
      streaming = false;
      scheduleNextPoll(OBS_CONFIG.pollIntervalMs);
    });
    void poll();
    return () => {
      active = false;
      unsubscribe();
      reads.close();
      cancelRequest?.();
      controller?.abort();
      window.clearTimeout(requestTimeout);
      window.clearTimeout(timer);
    };
  }, [catalogReady, gameId, scope, refetch]);

  return { scores, selected, connectionState, lastSyncedAt, lastSyncDurationMs, lastRecoveredAt, equipmentRevision };
}
