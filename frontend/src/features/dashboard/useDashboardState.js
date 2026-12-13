import { translate } from "../../shared/i18n/language.js";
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
import { fetchState, mutateCounter, patchMain, resetCounter } from "@/shared/api/stateApi.js";
import {
  diffScoreMutations,
  createMutationId,
  enqueueCounterMutations,
  getCounterMutationScopeKey,
  readCounterMutationQueue,
  rebaseScoresWithPendingMutations,
  removeCounterMutation,
  subscribeCounterMutationQueue,
} from "./counterMutationQueue.js";

const storageKey = (baseKey, gameId) => `${baseKey}:${gameId}`;
// Activate together with the server, backup, and rollback ledger support.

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
  const poolRevisionRef = useRef(null);
  const savingRef = useRef(false);
  const [saveVersion, setSaveVersion] = useState(0);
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
        poolRevisionRef.current = Number.isSafeInteger(apiState?.main?.poolRevision) ? { gameId, value: apiState.main.poolRevision } : null;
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
      || poolRevisionRef.current?.gameId !== gameId
      || savingRef.current
    ) return;
    const writeVersion = dirtyVersionRef.current;
    savingRef.current = true;
    patchMain({ selected: state.value, expectedPoolRevision: poolRevisionRef.current.value }, gameId)
      .then((result) => {
        if (poolRevisionRef.current?.gameId === gameId && Number.isSafeInteger(result.poolRevision)) poolRevisionRef.current.value = result.poolRevision;
        if (dirtyVersionRef.current === writeVersion) dirtyRef.current = false;
      })
      .catch((error) => {
        if (error.status === 409) {
          setWritableGameId(null);
          window.alert(translate("Danh sách nhân vật đã thay đổi ở phiên khác. Vui lòng tải lại trang trước khi lưu lại lựa chọn."));
        }
        console.warn("[sync] selected characters saved locally only", error);
      })
      .finally(() => {
        savingRef.current = false;
        if (dirtyVersionRef.current !== writeVersion) setSaveVersion((version) => version + 1);
      });
  }, [canManageSelection, gameId, hydratedGameId, isAuthenticated, state, writableGameId, saveVersion]);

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
  const resetSignal = `cc:reset:${scopeKey}`;
  const readScores = useCallback(() => normalizeScores(gameId, readScoreSnapshot(snapshotScope)), [gameId, snapshotScope]);
  const [state, setState] = useState(() => ({ gameId, scopeKey, value: readScores() }));
  const stateRef = useRef(state);
  const [hydratedGameId, setHydratedGameId] = useState(null);
  const [writableGameId, setWritableGameId] = useState(null);
  const [queueVersion, setQueueVersion] = useState(0);
  const [hydrationAttempt, setHydrationAttempt] = useState(0);
  const [syncFailure, setSyncFailure] = useState(null);
  const retryState = useRef(new Map());
  // Only use a revision that describes the scores shown in this account/game.
  const revisionRef = useRef(null);
  const flushingRef = useRef(false);
  const flushPromiseRef = useRef(null);
  const hydrationRequestsRef = useRef(new Map());
  const activeScopeRef = useRef(scopeKey);
  useEffect(() => { activeScopeRef.current = scopeKey; }, [scopeKey]);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      const localValue = readScores();
      setHydratedGameId(null);
      setWritableGameId(null);
      if (!isAuthenticated) {
        const nextState = { gameId, scopeKey, value: localValue };
        stateRef.current = nextState;
        setState(nextState);
        setWritableGameId(null);
        setHydratedGameId(scopeKey);
        return;
      }
  
      const hydration = fetchState(gameId)
        .then((apiState) => {
          if (!active) return;
          setWritableGameId(apiState?.authenticated ? scopeKey : null);
          revisionRef.current = { scopeKey, value: apiState?.main?.revision };
          const fromApi = apiState?.main?.scores;
          const serverValue = fromApi && typeof fromApi === "object"
            ? normalizeScores(gameId, fromApi)
            : localValue;
          const currentPendingMutations = user?.username
            ? readCounterMutationQueue(queueScope)
            : [];
          const acknowledged = new Set(apiState?.main?.acknowledgedMutationIds || []);
          const value = rebaseScoresWithPendingMutations(gameId, serverValue, currentPendingMutations.filter(item => !acknowledged.has(item.clientMutationId)));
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
            setWritableGameId(null);
            setSyncFailure({ scopeKey, status: Number(error?.status ?? 0) });
          }
        })
        .finally(() => {
          if (active) setHydratedGameId(scopeKey);
          if (hydrationRequestsRef.current.get(scopeKey) === hydration) hydrationRequestsRef.current.delete(scopeKey);
        });
      hydrationRequestsRef.current.set(scopeKey, hydration);
    });

    return () => {
      active = false;
    };
  }, [gameId, isAuthenticated, queueScope, queueScopeKey, user?.username, readScores, scopeKey, snapshotScope, hydrationAttempt]);

  useEffect(() => {
    if (state.scopeKey !== scopeKey) return;
    writeScoreSnapshot(snapshotScope, state.value);
  }, [gameId, state, scopeKey, snapshotScope]);

  useEffect(() => {
    const refreshQueue = (source) => {
      if (source === "storage") setHydrationAttempt((attempt) => attempt + 1);
      setQueueVersion((version) => version + 1);
    };
    const unsubscribe = subscribeCounterMutationQueue(queueScope, refreshQueue);
    const onReset = (event) => {
      if (event.key === resetSignal) setHydrationAttempt(n => n + 1);
    };
    window.addEventListener("storage", onReset);
    const onOnline = () => {
      setHydrationAttempt((attempt) => attempt + 1);
      refreshQueue();
    };
    window.addEventListener("online", onOnline);
    refreshQueue();
    return () => {
      unsubscribe();
      window.removeEventListener("storage", onReset);
      window.removeEventListener("online", onOnline);
    };
  }, [queueScope, queueScopeKey, resetSignal]);

  // Queue notifications and hydration can both restart a drain. Keep the
  // backoff on the failed item so new clicks cannot bypass it.
  useEffect(() => {
    const retry = retryState.current.get(scopeKey);
    if (!retry || !Number.isFinite(retry.until)) return;
    const timer = setTimeout(() => setQueueVersion(v => v + 1), Math.max(0, retry.until - Date.now()));
    return () => clearTimeout(timer);
  }, [scopeKey, syncFailure]);

  const flushQueue = useCallback(() => {
    if (flushPromiseRef.current) return flushPromiseRef.current;
    if (
      flushingRef.current
      || !isAuthenticated
      || !user?.username
      || writableGameId !== scopeKey
      || hydratedGameId !== scopeKey
    ) return Promise.resolve();

    let initialQueue;
    try { initialQueue = readCounterMutationQueue(queueScope); }
    catch {
      queueMicrotask(() => { if (activeScopeRef.current === scopeKey) setSyncFailure({ scopeKey, status: 0, storage: true }); });
      return Promise.resolve();
    }
    const failed = retryState.current.get(scopeKey);
    if (failed && failed.id !== initialQueue[0]?.clientMutationId) {
      retryState.current.delete(scopeKey);
      setSyncFailure(null);
    }
    if (!initialQueue.length) return Promise.resolve();
    if (failed?.id === initialQueue[0].clientMutationId && failed.until > Date.now()) {
      // Restore the retry button when returning from another game.
      setSyncFailure(current => current?.scopeKey === scopeKey ? current : { scopeKey, status: failed.status });
      return Promise.resolve();
    }

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      queueMicrotask(() => { if (activeScopeRef.current === scopeKey && navigator.onLine === false) setSyncFailure({ scopeKey, status: 0 }); });
      return Promise.resolve();
    }

    flushingRef.current = true;
    const drain = async () => {
      while (activeScopeRef.current === scopeKey) {
        while (hydrationRequestsRef.current.has(scopeKey)) await hydrationRequestsRef.current.get(scopeKey);
        if (activeScopeRef.current !== scopeKey) break;
        let mutation;
        try { mutation = readCounterMutationQueue(queueScope)[0]; }
        catch { setSyncFailure({ scopeKey, status: 0, storage: true }); break; }
        if (!mutation) break;

        try {
          const response = await mutateCounter(gameId, {
            owner: queueScope.owner,
            key: mutation.key,
            delta: mutation.delta,
            clientMutationId: mutation.clientMutationId,
          });
          removeCounterMutation(queueScope, mutation.clientMutationId);
          retryState.current.delete(scopeKey);
          if (revisionRef.current?.scopeKey === scopeKey) {
            const current = revisionRef.current.value;
            // A gap can represent another device's edit. Do not use that
            // revision to authorize clearing changes the user has not seen.
            if (response?.revision !== current) {
              revisionRef.current.value = Number.isSafeInteger(current) && response?.revision === current + 1 ? response.revision : null;
            }
          }
          if (hydrationRequestsRef.current.has(scopeKey)) {
            await hydrationRequestsRef.current.get(scopeKey);
            if (activeScopeRef.current === scopeKey) setHydrationAttempt(v => v + 1);
          }
          setSyncFailure(null);
        } catch (error) {
          const status = Number(error?.status ?? 0);
          const transient = [0, 408, 409, 429].includes(status) || status >= 500;
          const attempts = (retryState.current.get(scopeKey)?.attempts ?? 0) + 1;
          const until = transient && attempts <= 3 ? Date.now() + 1000 * 2 ** (attempts - 1) : Infinity;
          retryState.current.set(scopeKey, { id: mutation.clientMutationId, attempts, until, status });
          if (activeScopeRef.current === scopeKey) {
            setSyncFailure({ scopeKey, status });
            setHydrationAttempt(v => v + 1);
          }
          break;
        }
      }
    };
    // Serialize drains across tabs sharing this browser's offline queue.
    const operation = navigator.locks ? navigator.locks.request("cc-counter-" + scopeKey, drain) : drain();
    flushPromiseRef.current = operation.finally(() => {
      flushingRef.current = false;
      flushPromiseRef.current = null;
      if (activeScopeRef.current !== scopeKey) setQueueVersion((version) => version + 1);
    });
    return flushPromiseRef.current;
  }, [gameId, hydratedGameId, isAuthenticated, queueScope, user?.username, writableGameId, scopeKey]);

  useEffect(() => {
    void flushQueue();
  }, [flushQueue, queueVersion]);


  const setScores = useCallback((nextValue) => {
    const current = stateRef.current;
    const currentValue = current.scopeKey === scopeKey ? current.value : readScores();
    const value = typeof nextValue === "function" ? nextValue(currentValue) : nextValue;
    if (isAuthenticated && user?.username) {
      const mutations = diffScoreMutations(currentValue, value);
      if (mutations.length > 0) {
        try { enqueueCounterMutations(queueScope, mutations); }
        catch { setSyncFailure({ scopeKey, status: 0, storage: true }); return false; }
      }
    }
    const nextState = { gameId, scopeKey, value };
    stateRef.current = nextState;
    setState(nextState);
    return true;
  }, [gameId, isAuthenticated, queueScope, user?.username, readScores, scopeKey]);

  const resetServerScores = useCallback(async (resetScope, keys) => {
    if (!isAuthenticated || !user?.username || writableGameId !== scopeKey || hydratedGameId !== scopeKey) {
      throw new Error(translate("Đăng nhập lại để đồng bộ thao tác đặt lại."));
    }
    // Stop waiting for old writes without cancelling them. A timed-out
    // reset must never be dispatched later when that queue finally drains.
    let timer;
    try {
      await Promise.race([
        flushQueue(),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error(translate("Chưa đặt lại vì các lượt trước vẫn đang đồng bộ. Hãy thử lại sau."))), 5000);
        }),
      ]);
    } finally {
      clearTimeout(timer);
    }
    if (readCounterMutationQueue(queueScope).length > 0) {
      throw new Error(translate("Các thay đổi trước đó chưa đồng bộ. Hãy thử lại sau."));
    }

    const isCurrent = () => activeScopeRef.current === scopeKey && stateRef.current.scopeKey === scopeKey;
    if (!isCurrent()) throw new Error(translate("Đã chuyển tài khoản hoặc trò chơi."));
    const expectedRevision = revisionRef.current?.scopeKey === scopeKey ? revisionRef.current.value : null;
    if (!Number.isSafeInteger(expectedRevision) || hydrationRequestsRef.current.has(scopeKey)) {
      setHydrationAttempt(n => n + 1);
      throw new Error(translate("Đang cập nhật số mới. Kiểm tra lại trước khi đặt lại."));
    }

    const previous = stateRef.current.value;
    const selected = new Set(keys);
    const value = resetScope === "all" ? normalizeScores(gameId, {}) : {
      ...previous,
      ...Object.fromEntries(keys.map(key => [key, 0])),
      limitedHistory: previous.limitedHistory.filter(key => !selected.has(key)),
      standardHistory: previous.standardHistory.filter(key => !selected.has(key)),
    };
    let response;
    try {
      response = await resetCounter(gameId, {
        owner: queueScope.owner, scope: resetScope, keys: resetScope === "selection" ? keys : undefined, expectedRevision, clientMutationId: createMutationId(),
      });
      if (!response?.ok || response.revision !== expectedRevision + 1) throw new Error("Invalid reset response");
      // Reset bypasses the mutation queue, so other tabs need a separate signal.
      try { localStorage.setItem(resetSignal, String(response.revision)); }
      catch { /* The server has already committed the reset. */ }
    } catch (error) {
      if (isCurrent()) setHydrationAttempt(n => n + 1);
      throw new Error(error?.status === 409
        ? translate("Dữ liệu đã thay đổi. Kiểm tra số mới trước khi đặt lại.")
        : translate("Chưa xác nhận được thao tác đặt lại. Đang kiểm tra lại với máy chủ."));
    }
    if (!isCurrent()) throw new Error(translate("Đã chuyển tài khoản hoặc trò chơi."));
    if (stateRef.current.value !== previous || hydrationRequestsRef.current.has(scopeKey)) {
      setHydrationAttempt(n => n + 1);
    } else {
      revisionRef.current = { scopeKey, value: response.revision };
      const nextState = { gameId, scopeKey, value };
      stateRef.current = nextState;
      setState(nextState);
      writeScoreSnapshot(snapshotScope, value);
    }
    return { previous, next: value };
  }, [gameId, hydratedGameId, isAuthenticated, queueScope, scopeKey, snapshotScope, user?.username, writableGameId, flushQueue, resetSignal]);

  const pendingState = useMemo(() => {
    void queueVersion;
    try { return { count: user?.username ? readCounterMutationQueue(queueScope).length : 0, unreadable: false }; }
    catch { return { count: 0, unreadable: true }; }
  }, [queueScope, queueVersion, user?.username]);
  const retryPending = useCallback(() => {
    retryState.current.delete(scopeKey);
    setSyncFailure(null);
    setHydrationAttempt(v => v + 1);
    setQueueVersion(v => v + 1);
  }, [scopeKey]);
  return [state.scopeKey === scopeKey ? state.value : readScores(), setScores, resetServerScores, { pendingCount: pendingState.count, failed: pendingState.unreadable || syncFailure?.scopeKey === scopeKey, storageFailure: pendingState.unreadable || (syncFailure?.scopeKey === scopeKey && syncFailure.storage), retry: retryPending }];
}
