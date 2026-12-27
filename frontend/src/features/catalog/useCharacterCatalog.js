import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createGameCatalog, setCharacterEquipmentMapping, setRuntimeCharacterCatalog } from "@/shared/lib/games/catalog.js";
import { normalizeGameId } from "@/shared/lib/games/registry.js";
import { fetchCharacterCatalog } from "@/shared/api/catalogApi.js";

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

  const load = useCallback(async (background = false) => {
    const request = ++sequence.current;
    if (!background) setState((current) => current.gameId === gameId
      ? { ...current, loading: true, error: null }
      : { gameId, catalog: createGameCatalog(gameId), loading: true, error: null });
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
      if (!background) setState((current) => ({ ...current, gameId, loading: false, error }));
      throw error;
    }
  }, [gameId, poolType]);

  const invalidatePending = useCallback(() => { sequence.current += 1; }, []);
  useEffect(() => {
    let timer, stopped=false;
    const attempt = (delay) => load().catch(() => {
      if (!stopped && options.retry) timer = window.setTimeout(() => attempt(Math.min(15000, delay*2)), delay);
    });
    void attempt(1500);
    return () => {
      stopped=true;
      window.clearTimeout(timer);
      invalidatePending();
    };
  }, [load, invalidatePending, options.retry]);

  const visibleState = useMemo(() => state.gameId === gameId ? state : {
    gameId, catalog: createGameCatalog(gameId), loading: true, error: null,
  }, [gameId, state]);

  return useMemo(() => ({
    ...visibleState,
    refetch: load,
    limited: visibleState.catalog.availableCharacters.filter((character) => character.poolType === "limited"),
    standard: visibleState.catalog.availableCharacters.filter((character) => character.poolType === "standard"),
  }), [load, visibleState]);
}
