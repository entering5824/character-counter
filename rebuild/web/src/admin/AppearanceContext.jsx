/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useMemo, useState } from "react";
import { GAMES, readAppearance, writeAppearance } from "./appearance.js";
import { GAME_UI_META } from "../../../../src/shared/lib/games/ui.js";

const Context = createContext(null);
const PALETTES = {
  ...Object.fromEntries(Object.entries(GAME_UI_META).map(([id, theme]) => [id, { accent: theme.accent, canvas: theme.canvas, panel: theme.surface, raised: theme.surfaceRaised, border: "#526070" }])),
};
const NEUTRAL = { accent: "#ffda5c", canvas: "#151420", panel: "#242232", raised: "#302d42", border: "#514c68" };

function initialGame() {
  try {
    const requested = new URLSearchParams(window.location.search).get("game");
    if (GAMES.includes(requested)) return requested;
    const stored = localStorage.getItem("rebuild:admin-game");
    return GAMES.includes(stored) ? stored : "gi";
  } catch { return "gi"; }
}

export function AppearanceProvider({ children }) {
  const [game, setGameState] = useState(initialGame);
  const [preferences, setPreferences] = useState(() => Object.fromEntries(GAMES.map((id) => [id, readAppearance(localStorage, id)])));
  const appearance = preferences[game];
  function setGame(next) { if (!GAMES.includes(next)) return; try { localStorage.setItem("rebuild:admin-game", next); } catch { /* Keep selection for this session. */ } setGameState(next); }
  function setAppearance(patch) {
    const next = { ...appearance, ...patch };
    try { writeAppearance(localStorage, game, next); } catch { return false; }
    setPreferences((current) => ({ ...current, [game]: next }));
    return true;
  }
  const palette = appearance.mode === "neutral" ? NEUTRAL : PALETTES[game];
  const style = useMemo(() => ({ "--admin-accent": palette.accent, "--admin-canvas": palette.canvas, "--admin-panel": palette.panel, "--admin-raised": palette.raised, "--admin-border": palette.border }), [palette]);
  return <Context.Provider value={{ game, setGame, appearance, setAppearance }}><div className="admin-theme" data-density={appearance.density} style={style}>{children}</div></Context.Provider>;
}
export function useAppearance() { const value = useContext(Context); if (!value) throw new Error("AppearanceProvider is required"); return value; }
