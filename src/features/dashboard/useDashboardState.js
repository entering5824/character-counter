import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  STORAGE_SELECTED,
  createGameCatalog,
  setCharacterEquipmentMapping,
} from "@/shared/lib/games/catalog.js";
import { readScoreSnapshot, writeScoreSnapshot, scoreSnapshotKey } from "@/shared/lib/scoreSnapshot.js";
import { useGame } from "@/shared/lib/games/GameContext.jsx";
import { useAuth } from "@/features/auth/AuthProvider.jsx";
import { PRIVATE_CAPABILITIES } from "@/shared/lib/privateAccess.js";
import { DashboardStateContext } from "./DashboardStateContext.js";
import { normalizeGameId } from "@/shared/lib/games/registry.js";
import { normalizeScores, normalizeSelected } from "@/shared/lib/scoreUtils.js";
import { fetchState, mutateCounter, patchMain } from "@/shared/api/stateApi.js";
import {
  diffScoreMutations,
  enqueueCounterMutations,
  getCounterMutationScopeKey,
  markCounterMutationAttempt,
  readCounterMutationQueue,
  rebaseScoresWithPendingMutations,
  removeCounterMutation,
  subscribeCounterMutationQueue,
} from "./counterMutationQueue.js";

const storageKey = (baseKey, gameId) => `${baseKey}:${gameId}`;

function readJsonStorage(baseKey, gameId, legacyKey, fallback) {
  const key = storageKey(baseKey, gameId);
  try {
    const current = localStorage.getItem(key);
    if (current != null) return JSON.parse(current);
    if (gameId === "zzz" && legacyKey) {
      const legacy = localStorage.getItem(legacyKey);
      if (legacy != null) return JSON.parse(legacy);
    }
  } catch {
    // Ignore malformed or unavailable local storage.
  }
  return fallback;
}

function readSelected(gameId) {
  const defaults = [...createGameCatalog(gameId).defaultSelected];
  return normalizeSelected(gameId, readJsonStorage(STORAGE_SELECTED, gameId, STORAGE_SELECTED, defaults));
}

export function useSelectedCharactersState(requestedGameId) {
  const { gameId: contextGameId } = useGame();
  const { isAuthenticated, hasPrivateCapability } = useAuth();
  const canManageSelection = hasPrivateCapability(PRIVATE_CAPABILITIES.SETTINGS);
  const gameId = normalizeGameId(requestedGameId ?? contextGameId);
  const [state, setState] = useState(() => ({ gameId, value: readSelected(gameId) }));
  const dirtyRef = useRef(false);
  const dirtyVersionRef = useRef(0);
  const [hydratedGameId, setHydratedGameId] = useState(null);
  const [writableGameId, setWritableGameId] = useState(null);

  useEffect(() => {
    let active = true;
    const localValue = readSelected(gameId);

    if (!isAuthenticated) {
      return () => { active = false; };
    }

    fetchState(gameId)
      .then((apiState) => {
        if (!active) return;
        setWritableGameId(apiState?.authenticated ? gameId : null);
        const fromApi = apiState?.main?.selected;
        const value = Array.isArray(fromApi) ? normalizeSelected(gameId, fromApi) : localValue;
        if (!dirtyRef.current) {
          setState({ gameId, value });
          localStorage.setItem(storageKey(STORAGE_SELECTED, gameId), JSON.stringify(value));
        }
        setCharacterEquipmentMapping(
          gameId,
          apiState?.main?.characterEquipment ?? apiState?.main?.characterWEngines ?? {},
        );
      })
      .catch(() => {
        if (active) setState({ gameId, value: localValue });
        if (active) setWritableGameId(null);
      })
      .finally(() => {
        if (active) setHydratedGameId(gameId);
      });

    return () => {
      active = false;
    };
  }, [gameId, isAuthenticated]);

  useEffect(() => {
    if (state.gameId !== gameId) return;
    localStorage.setItem(storageKey(STORAGE_SELECTED, gameId), JSON.stringify(state.value));
  }, [gameId, state]);

  useEffect(() => {
    if (
      !dirtyRef.current
      || !isAuthenticated
      || !canManageSelection
      || writableGameId !== gameId
      || hydratedGameId !== gameId
      || state.gameId !== gameId
    ) return;
    const writeVersion = dirtyVersionRef.current;
    patchMain({ selected: state.value }, gameId)
      .then(() => {
        if (dirtyVersionRef.current === writeVersion) dirtyRef.current = false;
      })
      .catch((error) => {
        console.warn("[sync] selected characters saved locally only", error);
      });
  }, [canManageSelection, gameId, hydratedGameId, isAuthenticated, state, writableGameId]);

  const setSelected = useCallback((nextValue) => {
    if (!canManageSelection) return;
    setState((current) => {
      const currentValue = current.gameId === gameId ? current.value : readSelected(gameId);
      const value = typeof nextValue === "function" ? nextValue(currentValue) : nextValue;
      dirtyRef.current = true;
      dirtyVersionRef.current += 1;
      return { gameId, value };
    });
  }, [canManageSelection, gameId]);

  return [state.gameId === gameId ? state.value : readSelected(gameId), setSelected];
}

export function useSelectedCharacters() {
  const context = useContext(DashboardStateContext);
  if (!context) throw new Error("useSelectedCharacters must be used within DashboardStateProvider");
  return [context.selectedCharacters, context.setSelectedCharacters];
}

export function useScores(requestedGameId) {
  const { gameId: contextGameId } = useGame();
  const { isAuthenticated, user } = useAuth();
  const gameId = normalizeGameId(requestedGameId ?? contextGameId);
  const queueScope = useMemo(() => ({ owner: user?.username, game: gameId }), [gameId, user?.username]);
  const queueScopeKey = getCounterMutationScopeKey(queueScope);
  const snapshotScope = useMemo(() => ({ owner: user?.id || user?.username, game: gameId, counterId: "default" }), [gameId, user?.id, user?.username]);
  const scopeKey = scoreSnapshotKey(snapshotScope);
  const readScores = useCallback(() => normalizeScores(gameId, readScoreSnapshot(snapshotScope)), [gameId, snapshotScope]);
  const [state, setState] = useState(() => ({ gameId, scopeKey, value: readScores() }));
  const stateRef = useRef(state);
  const [hydratedGameId, setHydratedGameId] = useState(null);
  const [writableGameId, setWritableGameId] = useState(null);
  const [queueVersion, setQueueVersion] = useState(0);
  const flushingRef = useRef(false);
  const hydrationRequestsRef = useRef(new Map());
  const activeScopeRef = useRef(scopeKey);
  useEffect(() => { activeScopeRef.current = scopeKey; }, [scopeKey]);
  const retryTimerRef = useRef(null);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    let active = true;
    const localValue = readScores();
    setHydratedGameId(null);
    setWritableGameId(null);
    if (!isAuthenticated) {
      const nextState = { gameId, scopeKey, value: localValue };
      stateRef.current = nextState;
      setState(nextState);
      setWritableGameId(null);
      setHydratedGameId(scopeKey);
      return () => { active = false; };
    }

    const hydration = fetchState(gameId)
      .then((apiState) => {
        if (!active) return;
        setWritableGameId(apiState?.authenticated ? scopeKey : null);
        const fromApi = apiState?.main?.scores;
        const serverValue = fromApi && typeof fromApi === "object"
          ? normalizeScores(gameId, fromApi)
          : localValue;
        const acknowledged = new Set(apiState?.main?.acknowledgedMutationIds || []);
        for (const mutation of readCounterMutationQueue(queueScope)) if (acknowledged.has(mutation.clientMutationId)) removeCounterMutation(queueScope, mutation.clientMutationId);
        const currentPendingMutations = user?.username ? readCounterMutationQueue(queueScope) : [];
        const value = rebaseScoresWithPendingMutations(gameId, serverValue, currentPendingMutations);
        const nextState = { gameId, scopeKey, value };
        stateRef.current = nextState;
        setState(nextState);
        writeScoreSnapshot(snapshotScope, value);
        setCharacterEquipmentMapping(
          gameId,
          apiState?.main?.characterEquipment ?? apiState?.main?.characterWEngines ?? {},
        );
      })
      .catch((error) => {
        if (active) {
          const fallbackValue = stateRef.current.scopeKey === scopeKey
            ? stateRef.current.value
            : readScores();
          const nextState = { gameId, scopeKey, value: fallbackValue };
          stateRef.current = nextState;
          setState(nextState);
          setWritableGameId(isAuthenticated && Number(error?.status ?? 0) !== 401 ? scopeKey : null);
        }
      })
      .finally(() => {
        if (active) setHydratedGameId(scopeKey);
        if (hydrationRequestsRef.current.get(scopeKey) === hydration) hydrationRequestsRef.current.delete(scopeKey);
      });
    hydrationRequestsRef.current.set(scopeKey, hydration);

    return () => {
      active = false;
    };
  }, [gameId, isAuthenticated, queueScope, queueScopeKey, user?.username, readScores, scopeKey, snapshotScope]);

  useEffect(() => {
    if (state.scopeKey !== scopeKey) return;
    writeScoreSnapshot(snapshotScope, state.value);
  }, [gameId, state, scopeKey, snapshotScope]);

  useEffect(() => {
    const refreshQueue = () => {
      setQueueVersion((version) => version + 1);
    };
    const unsubscribe = subscribeCounterMutationQueue(queueScope, refreshQueue);
    const onOnline = () => refreshQueue();
    window.addEventListener("online", onOnline);
    refreshQueue();
    return () => {
      unsubscribe();
      window.removeEventListener("online", onOnline);
    };
  }, [queueScope, queueScopeKey]);

  const flushQueue = useCallback(async () => {
    if (
      flushingRef.current
      || !isAuthenticated
      || !user?.username
      || writableGameId !== scopeKey
      || hydratedGameId !== scopeKey
    ) return;

    const initialQueue = readCounterMutationQueue(queueScope);
    if (initialQueue.length === 0) return;

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return;
    }

    flushingRef.current = true;
    try {
      while (activeScopeRef.current === scopeKey) {
        const mutation = readCounterMutationQueue(queueScope)[0];
        if (!mutation) break;

        markCounterMutationAttempt(queueScope, mutation.clientMutationId);
        try {
          await mutateCounter(gameId, {
            owner: queueScope.owner,
            key: mutation.key,
            delta: mutation.delta,
            clientMutationId: mutation.clientMutationId,
          });
          // A request started before this mutation may return an older snapshot.
          // Keep the mutation in the queue until every current hydration for its
          // scope has reconciled it, including a rapid switch away and back.
          while (hydrationRequestsRef.current.has(scopeKey)) {
            await hydrationRequestsRef.current.get(scopeKey);
          }
          removeCounterMutation(queueScope, mutation.clientMutationId);
        } catch (error) {
          const attempts = mutation.attempts + 1;
          if (![400, 401, 403, 404].includes(Number(error?.status ?? 0))) {
            const retryDelay = Math.min(30_000, 2_000 * (2 ** Math.min(attempts, 4)));
            clearTimeout(retryTimerRef.current);
            retryTimerRef.current = setTimeout(() => {
              setQueueVersion((version) => version + 1);
            }, retryDelay);
          }
          break;
        }
      }
    } finally {
      flushingRef.current = false;
      if (activeScopeRef.current !== scopeKey) setQueueVersion((version) => version + 1);
    }
  }, [gameId, hydratedGameId, isAuthenticated, queueScope, user?.username, writableGameId, scopeKey]);

  useEffect(() => {
    void flushQueue();
  }, [flushQueue, queueVersion]);

  useEffect(() => () => clearTimeout(retryTimerRef.current), []);

  const setScores = useCallback((nextValue) => {
    const current = stateRef.current;
    const currentValue = current.scopeKey === scopeKey ? current.value : readScores();
    const value = typeof nextValue === "function" ? nextValue(currentValue) : nextValue;
    const nextState = { gameId, scopeKey, value };
    stateRef.current = nextState;
    setState(nextState);

    if (isAuthenticated && user?.username) {
      const mutations = diffScoreMutations(currentValue, value);
      if (mutations.length > 0) enqueueCounterMutations(queueScope, mutations);
    }
  }, [gameId, isAuthenticated, queueScope, user?.username, readScores, scopeKey]);

  return [state.scopeKey === scopeKey ? state.value : readScores(), setScores];
}

