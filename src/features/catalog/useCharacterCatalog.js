import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createCatalogFromRuntime, createGameCatalog, setCharacterEquipmentMapping, setRuntimeCharacterCatalog } from "@/shared/lib/games/catalog.js";
import { normalizeGameId } from "@/shared/lib/games/registry.js";
import { fetchCharacterCatalog } from "@/shared/api/catalogApi.js";

const catalogListeners = new Set();

export function notifyCharacterCatalogChanged(gameId) {
  for (const listener of catalogListeners) listener(normalizeGameId(gameId));
}

export function useCharacterCatalog(requestedGameId, options = {}) {
  const gameId = normalizeGameId(requestedGameId);
  const sequence = useRef(0);
  const poolType = options.params?.poolType;
  const [state, setState] = useState(() => ({
    gameId,
    catalog: createGameCatalog(gameId),
    loading: true,
    error: null,
  }));

  const load = useCallback(async () => {
    const request = ++sequence.current;
    setState((current) => current.gameId === gameId
      ? { ...current, loading: true, error: null }
      : { gameId, catalog: createCatalogFromRuntime(gameId), loading: true, error: null });
    try {
      const payload = await fetchCharacterCatalog(gameId, { poolType });
      if (request !== sequence.current) return null;
      const catalog = setRuntimeCharacterCatalog(gameId, payload);
      const mapping = {};
      for (const character of catalog.availableCharacters) {
        if (character.equipmentId) mapping[character.slug || character.name] = character.equipmentId;
      }
      setCharacterEquipmentMapping(gameId, mapping);
      setState({ gameId, catalog, loading: false, error: null });
      return catalog;
    } catch (error) {
      if (request !== sequence.current) return null;
      setState((current) => ({ ...current, gameId, loading: false, error }));
      throw error;
    }
  }, [gameId, poolType]);

  const invalidatePending = useCallback(() => { sequence.current += 1; }, []);
  useEffect(() => {
    load().catch(() => {});
    return invalidatePending;
  }, [load, invalidatePending]);

  useEffect(() => {
    const listener = (changedGameId) => {
      if (changedGameId === gameId) load().catch(() => {});
    };
    catalogListeners.add(listener);
    return () => catalogListeners.delete(listener);
  }, [gameId, load]);

  const visibleState = useMemo(() => state.gameId === gameId ? state : {
    gameId, catalog: createCatalogFromRuntime(gameId), loading: true, error: null,
  }, [gameId, state]);

  return useMemo(() => ({
    ...visibleState,
    refetch: load,
    limited: visibleState.catalog.availableCharacters.filter((character) => character.poolType === "limited"),
    standard: visibleState.catalog.availableCharacters.filter((character) => character.poolType === "standard"),
  }), [load, visibleState]);
}
