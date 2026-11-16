import { useNavigate } from "react-router-dom";
import { useGame } from "@/shared/lib/games/GameContext.jsx";
import { GAME_IDS, getGameConfig, normalizeGameId } from "@/shared/lib/games/registry.js";
import { getGameUiMeta } from "@/shared/lib/games/ui.js";

export default function GameSwitcher({ value, routeBase = null, routeSuffix = "", routeQuery = "", compact = false, requestNavigation = null }) {
  const navigate = useNavigate();
  const { gameId: contextGameId, setGameId } = useGame();
  const gameId = normalizeGameId(value ?? contextGameId);
  const visibleGameIds = GAME_IDS;

  const selectGame = (nextGameId) => {
    if (nextGameId === gameId) return;
    const action = () => {
      setGameId(nextGameId);
      if (routeBase) {
        const query = routeQuery ? `?${String(routeQuery).replace(/^\?/, "")}` : "";
        navigate(`${routeBase}/${nextGameId}${routeSuffix ? `/${routeSuffix}` : ""}${query}`);
      }
    };
    if (typeof requestNavigation === "function") requestNavigation(action);
    else action();
  };

  return (
    <div
      className={["cc-game-switcher", compact ? "cc-game-switcher--compact" : ""].join(" ")}
      style={{ "--cc-game-count": visibleGameIds.length }}
      role="group"
      aria-label="Chọn game"
    >
      {visibleGameIds.map((id) => {
        const config = getGameConfig(id);
        const meta = getGameUiMeta(id);
        const active = gameId === id;
        return (
          <button
            key={id}
            type="button"
            className={["cc-game-option", `cc-game-option--${meta.tone}`, active ? "is-active" : ""].join(" ")}
            onClick={() => selectGame(id)}
            aria-pressed={active}
            title={config.label}
          >
            <span className="cc-game-logo" aria-hidden="true"><img src={meta.logo} alt="" /></span>
            <span className="cc-game-copy">
              <span className="cc-game-short">{meta.short}</span>
              {!compact ? <span className="cc-game-label">{config.label}</span> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
