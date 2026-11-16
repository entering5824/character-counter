/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_GAME_ID, GAME_IDS, getGameConfig, normalizeGameId } from "./registry.js";
import { SELECTED_GAME_STORAGE_KEY } from "@/shared/config/storage.js";
const GameContext = createContext(null);
const APPEARANCE_PREFIX = "cc:appearance:";
const DEFAULT_APPEARANCE = Object.freeze({ mode: "game", density: "comfortable" });

function readAppearance(gameId) {
  try {
    const value = JSON.parse(localStorage.getItem(`${APPEARANCE_PREFIX}${gameId}`) || "null");
    return {
      mode: value?.mode === "neutral" ? "neutral" : "game",
      density: ["compact", "comfortable", "spacious"].includes(value?.density) ? value.density : DEFAULT_APPEARANCE.density,
    };
  } catch {
    return { ...DEFAULT_APPEARANCE };
  }
}

function readStoredGameId() {
  try {
    return normalizeGameId(localStorage.getItem(SELECTED_GAME_STORAGE_KEY));
  } catch {
    return DEFAULT_GAME_ID;
  }
}

export function GameProvider({ children }) {
  const [gameId, setGameIdState] = useState(readStoredGameId);
  const [appearanceByGame, setAppearanceByGame] = useState(() => Object.fromEntries(
    GAME_IDS.map((id) => [id, readAppearance(id)]),
  ));
  const appearance = appearanceByGame[gameId] || DEFAULT_APPEARANCE;
  const persistedAppearance = useRef(appearanceByGame);

  useEffect(() => {
    for (const id of GAME_IDS) {
      if (persistedAppearance.current[id] === appearanceByGame[id]) continue;
      try { localStorage.setItem(`${APPEARANCE_PREFIX}${id}`, JSON.stringify(appearanceByGame[id])); } catch { /* Keep the in-memory preference. */ }
    }
    persistedAppearance.current = appearanceByGame;
  }, [appearanceByGame]);

  useEffect(() => {
    document.body.classList.remove("cc-density-compact", "cc-density-comfortable", "cc-density-spacious");
    document.body.classList.add(`cc-density-${appearance.density}`);
    document.documentElement.dataset.gameTheme = gameId;
    return () => { delete document.documentElement.dataset.gameTheme; };
  }, [appearance.density, gameId]);

  const setAppearance = useCallback((nextValue) => {
    setAppearanceByGame((current) => {
      const currentAppearance = current[gameId] || DEFAULT_APPEARANCE;
      const patch = typeof nextValue === "function" ? nextValue(currentAppearance) : nextValue;
      const next = {
        mode: patch?.mode === undefined ? currentAppearance.mode : patch.mode === "neutral" ? "neutral" : "game",
        density: patch?.density === undefined ? currentAppearance.density : ["compact", "comfortable", "spacious"].includes(patch.density) ? patch.density : currentAppearance.density,
      };
      return { ...current, [gameId]: next };
    });
  }, [gameId]);
  const setGameId = useCallback((nextGameId) => {
    const normalized = normalizeGameId(nextGameId);
    try { localStorage.setItem(SELECTED_GAME_STORAGE_KEY, normalized); } catch { /* Keep the in-memory selection. */ }
    setGameIdState(normalized);
  }, []);
  const getAppearance = useCallback((requestedGameId) => (
    appearanceByGame[normalizeGameId(requestedGameId)] || DEFAULT_APPEARANCE
  ), [appearanceByGame]);
  const value = useMemo(() => ({
    gameId, gameConfig: getGameConfig(gameId), appearance, getAppearance, setAppearance, setGameId,
  }), [appearance, gameId, getAppearance, setAppearance, setGameId]);

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame() {
  const context = useContext(GameContext);
  if (!context) throw new Error("useGame must be used within GameProvider");
  return context;
}
