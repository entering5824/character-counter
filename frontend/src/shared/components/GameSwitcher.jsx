import { translate } from "../i18n/language.js";
import { useNavigate } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { useGame } from "@/shared/lib/games/GameContext.jsx";
import { GAME_IDS, getGameConfig, normalizeGameId } from "@/shared/lib/games/registry.js";
import { getGameUiMeta } from "@/shared/lib/games/ui.js";
import "./GameDropdown.css";

export default function GameSwitcher({ value = undefined, routeBase = null, routeSuffix = "", routeQuery = "", compact = false, dropdown = false, requestNavigation = null }) {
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

  if (dropdown) {
    const meta = getGameUiMeta(gameId);
    return (
      <label className="cc-game-dropdown" style={{ "--cc-picker-accent": meta.accent }}>
        <span className="cc-game-dropdown__logo" aria-hidden="true"><img src={meta.logo} alt="" /></span>
        <span className="cc-game-dropdown__caption" aria-hidden="true">{translate("Trò chơi")}</span>
        <select value={gameId} onChange={(event) => selectGame(event.target.value)} aria-label={translate("Chọn game")}>
          {visibleGameIds.map((id) => {
            const { accent, logo } = getGameUiMeta(id);
            return <option key={id} value={id} style={{ "--cc-option-accent": accent, "--cc-option-logo": `url("${logo}")` }}>{getGameConfig(id).label}</option>;
          })}
        </select>
        <ChevronDown className="cc-game-dropdown__chevron" size={18} aria-hidden="true" />
      </label>
    );
  }

  return (
    <div
      className={["cc-game-switcher", compact ? "cc-game-switcher--compact" : ""].join(" ")}
      style={{ "--cc-game-count": visibleGameIds.length }}
      role="group"
      aria-label={translate("Chọn game")}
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
