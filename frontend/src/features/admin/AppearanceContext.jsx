/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useCallback, useMemo, useState } from "react";
import { GAMES, ADMIN_DENSITY, readAdminGame } from "./appearance.js";
import { GAME_UI_META } from "../../shared/lib/games/ui.js";

const Context = createContext(null);
const PALETTES = {
  ...Object.fromEntries(Object.entries(GAME_UI_META).map(([id, theme]) => [id, { accent: theme.accent, canvas: theme.canvas, panel: theme.surface, raised: theme.surfaceRaised, border: "#526070" }])),
};


export function AppearanceProvider({ children }) {
  const [game, setGameState] = useState(() => readAdminGame(() => localStorage, window.location.search));
  const setGame = useCallback((next) => { if (!GAMES.includes(next)) return; try { localStorage.setItem("rebuild:admin-game", next); } catch { /* Keep selection for this session. */ } setGameState(next); }, []);
  const palette = PALETTES[game];
  const style = useMemo(() => ({ "--admin-accent": palette.accent, "--admin-canvas": palette.canvas, "--admin-panel": palette.panel, "--admin-raised": palette.raised, "--admin-border": palette.border }), [palette]);
  return <Context.Provider value={{ game, setGame }}><div className="admin-theme" data-density={ADMIN_DENSITY} style={style}>{children}</div></Context.Provider>;
}
export function useAppearance() { const value = useContext(Context); if (!value) throw new Error("AppearanceProvider is required"); return value; }
