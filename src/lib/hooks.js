import { useCallback, useEffect, useState } from "react";
import {
  STORAGE_SCORES,
  STORAGE_SELECTED,
  STORAGE_UNIQUE_EQUIPMENT,
  LEGACY_STORAGE_UNIQUE_EQUIPMENT,
  createGameCatalog,
  setCharacterEquipmentMapping,
} from "./constants.js";
import { useGame } from "./gameContext.jsx";
import { normalizeGameId } from "./games/registry.js";
import { normalizeScores, normalizeSelected } from "./scoreUtils.js";
import { fetchState, patchCount, patchMain } from "./stateApi.js";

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

function readScores(gameId) {
  return normalizeScores(gameId, readJsonStorage(STORAGE_SCORES, gameId, STORAGE_SCORES, {}));
}

export function useSelectedCharacters(requestedGameId) {
  const { gameId: contextGameId } = useGame();
  const gameId = normalizeGameId(requestedGameId ?? contextGameId);
  const [state, setState] = useState(() => ({ gameId, value: readSelected(gameId) }));
  const [hydratedGameId, setHydratedGameId] = useState(null);

  useEffect(() => {
    let active = true;
    const localValue = readSelected(gameId);

    fetchState(gameId)
      .then((apiState) => {
        if (!active) return;
        const fromApi = apiState?.main?.selected;
        const value = Array.isArray(fromApi) ? normalizeSelected(gameId, fromApi) : localValue;
        setState({ gameId, value });
        localStorage.setItem(storageKey(STORAGE_SELECTED, gameId), JSON.stringify(value));
        setCharacterEquipmentMapping(
          gameId,
          apiState?.main?.characterEquipment ?? apiState?.main?.characterWEngines ?? {},
        );
      })
      .catch(() => {
        if (active) setState({ gameId, value: localValue });
      })
      .finally(() => {
        if (active) setHydratedGameId(gameId);
      });

    return () => {
      active = false;
    };
  }, [gameId]);

  useEffect(() => {
    if (state.gameId !== gameId) return;
    localStorage.setItem(storageKey(STORAGE_SELECTED, gameId), JSON.stringify(state.value));
  }, [gameId, state]);

  useEffect(() => {
    if (hydratedGameId !== gameId || state.gameId !== gameId) return;
    patchMain({ selected: state.value }, gameId).catch(() => {
      // Keep local fallback if API is unavailable.
    });
  }, [gameId, hydratedGameId, state]);

  const setSelected = useCallback((nextValue) => {
    setState((current) => {
      const currentValue = current.gameId === gameId ? current.value : readSelected(gameId);
      const value = typeof nextValue === "function" ? nextValue(currentValue) : nextValue;
      return { gameId, value };
    });
  }, [gameId]);

  return [state.gameId === gameId ? state.value : readSelected(gameId), setSelected];
}

export function useScores(requestedGameId) {
  const { gameId: contextGameId } = useGame();
  const gameId = normalizeGameId(requestedGameId ?? contextGameId);
  const [state, setState] = useState(() => ({ gameId, value: readScores(gameId) }));
  const [hydratedGameId, setHydratedGameId] = useState(null);

  useEffect(() => {
    let active = true;
    const localValue = readScores(gameId);

    fetchState(gameId)
      .then((apiState) => {
        if (!active) return;
        const fromApi = apiState?.main?.scores;
        const value = fromApi && typeof fromApi === "object"
          ? normalizeScores(gameId, fromApi)
          : localValue;
        setState({ gameId, value });
        localStorage.setItem(storageKey(STORAGE_SCORES, gameId), JSON.stringify(value));
        setCharacterEquipmentMapping(
          gameId,
          apiState?.main?.characterEquipment ?? apiState?.main?.characterWEngines ?? {},
        );
      })
      .catch(() => {
        if (active) setState({ gameId, value: localValue });
      })
      .finally(() => {
        if (active) setHydratedGameId(gameId);
      });

    return () => {
      active = false;
    };
  }, [gameId]);

  useEffect(() => {
    if (state.gameId !== gameId) return;
    localStorage.setItem(storageKey(STORAGE_SCORES, gameId), JSON.stringify(state.value));
  }, [gameId, state]);

  useEffect(() => {
    if (hydratedGameId !== gameId || state.gameId !== gameId) return;
    patchMain({ scores: state.value }, gameId).catch(() => {
      // Keep local fallback if API is unavailable.
    });
    patchCount({
      win: Number(state.value.win ?? 0),
      lose: Number(state.value.lose ?? 0),
      x2: Number(state.value.noDoi ?? 0),
      x3: Number(state.value.noBa ?? 0),
    }, gameId).catch(() => {
      // Keep local fallback if API is unavailable.
    });
  }, [gameId, hydratedGameId, state]);

  const setScores = useCallback((nextValue) => {
    setState((current) => {
      const currentValue = current.gameId === gameId ? current.value : readScores(gameId);
      const value = typeof nextValue === "function" ? nextValue(currentValue) : nextValue;
      return { gameId, value };
    });
  }, [gameId]);

  return [state.gameId === gameId ? state.value : readScores(gameId), setScores];
}

export function useUniqueEquipment(requestedGameId) {
  const { gameId: contextGameId } = useGame();
  const gameId = normalizeGameId(requestedGameId ?? contextGameId);
  const key = storageKey(STORAGE_UNIQUE_EQUIPMENT, gameId);
  const [state, setState] = useState(() => ({
    gameId,
    value: Boolean(readJsonStorage(STORAGE_UNIQUE_EQUIPMENT, gameId, LEGACY_STORAGE_UNIQUE_EQUIPMENT, false)),
  }));

  useEffect(() => {
    if (state.gameId === gameId) localStorage.setItem(key, JSON.stringify(state.value));
  }, [gameId, key, state]);

  const setUnique = useCallback((nextValue) => {
    setState((current) => {
      const currentValue = current.gameId === gameId ? current.value : false;
      const value = typeof nextValue === "function" ? nextValue(currentValue) : nextValue;
      return { gameId, value: Boolean(value) };
    });
  }, [gameId]);

  const currentValue = state.gameId === gameId
    ? state.value
    : Boolean(readJsonStorage(STORAGE_UNIQUE_EQUIPMENT, gameId, LEGACY_STORAGE_UNIQUE_EQUIPMENT, false));
  return [currentValue, setUnique];
}
