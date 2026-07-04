/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useMemo, useState } from "react";
import { DEFAULT_GAME_ID, getGameConfig, normalizeGameId } from "./games/registry.js";

const SELECTED_GAME_KEY = "selectedGame";
const GameContext = createContext(null);

function readStoredGameId() {
  try {
    return normalizeGameId(localStorage.getItem(SELECTED_GAME_KEY));
  } catch {
    return DEFAULT_GAME_ID;
  }
}

export function GameProvider({ children }) {
  const [gameId, setGameIdState] = useState(readStoredGameId);
  const value = useMemo(() => ({
    gameId,
    gameConfig: getGameConfig(gameId),
    setGameId(nextGameId) {
      const normalized = normalizeGameId(nextGameId);
      localStorage.setItem(SELECTED_GAME_KEY, normalized);
      setGameIdState(normalized);
    },
  }), [gameId]);

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame() {
  const context = useContext(GameContext);
  if (!context) throw new Error("useGame must be used within GameProvider");
  return context;
}
