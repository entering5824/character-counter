import { useNavigate } from "react-router-dom";
import { useGame } from "../lib/gameContext.jsx";
import { GAME_IDS, getGameConfig, normalizeGameId } from "../lib/games/registry.js";

export default function GameSwitcher({ value, routeBase = null, compact = false }) {
  const navigate = useNavigate();
  const { gameId: contextGameId, setGameId } = useGame();
  const gameId = normalizeGameId(value ?? contextGameId);

  const selectGame = (nextGameId) => {
    setGameId(nextGameId);
    if (routeBase) navigate(`${routeBase}/${nextGameId}`);
  };

  return (
    <div
      className="flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-zinc-800 bg-black/30 p-1"
      role="group"
      aria-label="Chọn game"
    >
      {GAME_IDS.map((id) => {
        const active = id === gameId;
        const config = getGameConfig(id);
        return (
          <button
            key={id}
            type="button"
            onClick={() => selectGame(id)}
            className={[
              "shrink-0 rounded-lg px-3 py-2 text-xs font-black uppercase tracking-[0.08em] transition",
              compact ? "px-2 py-1.5" : "",
              active
                ? "bg-violet-600 text-white shadow-[0_6px_16px_rgba(124,58,237,0.24)]"
                : "text-zinc-400 hover:bg-zinc-800 hover:text-white",
            ].join(" ")}
            aria-pressed={active}
            title={config.label}
          >
            {id === "gi" ? "GI" : id.toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}
