import { useNavigate } from "react-router-dom";
import { useGame } from "../lib/gameContext.jsx";
import { GAME_IDS, getGameConfig, normalizeGameId } from "../lib/games/registry.js";
import { getGameUiMeta } from "../lib/gameUi.js";

export default function GameSwitcher({ value, routeBase = null, compact = false }) {
  const navigate = useNavigate();
  const { gameId: contextGameId, setGameId } = useGame();
  const gameId = normalizeGameId(value ?? contextGameId);

  const selectGame = (nextGameId) => {
    setGameId(nextGameId);
    if (routeBase) navigate(`${routeBase}/${nextGameId}`);
  };

  return (
    <div className={["cc-game-switcher", compact ? "cc-game-switcher--compact" : ""].join(" ")} role="group" aria-label="Chọn game">
      {GAME_IDS.map((id) => {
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
