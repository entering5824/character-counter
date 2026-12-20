import { translate } from "../../shared/i18n/language.js";
import { memo, useCallback } from "react";
import ScoreStepper from "@/shared/components/ScoreStepper.jsx";
import { CharacterImage } from "@/shared/components/AssetImage.jsx";
import { getCharacterElementSymbol, getGameUiMeta } from "@/shared/lib/games/ui.js";
export { MemoLimitedCharacterCard } from "./LimitedCharacterCard.jsx";

function CharacterName({ character, gameTheme }) {
  const symbol = getCharacterElementSymbol(gameTheme, character);
  const elementName = character.element ?? character.elementType ?? character.attribute ?? character.vision ?? character.combatType ?? character.damageType;
  return (
    <span className="line-clamp-2 min-w-0 text-[14px] font-extrabold leading-tight text-white/90" title={character.name}>
      {symbol ? <span className="cc-character-element" aria-label={elementName}>{symbol}</span> : null}
      {character.name}
    </span>
  );
}

function characterKey(character) {
  return character?.slug || character?.name || "";
}

function StandardCharacterCard({
  character,
  value,
  onScoreChange,
  canEditValue,
  onRequestReset,
  counterFeedbackSound = false,
}) {
  const scoreKey = characterKey(character);
  const changeCharacter = useCallback((delta) => onScoreChange(scoreKey, delta), [scoreKey, onScoreChange]);
  const resetCharacter = useCallback(() => onRequestReset([scoreKey], character.name, Number(value !== 0)), [scoreKey, character.name, onRequestReset, value]);
  const gameTheme = getGameUiMeta(character.game);
  const hasPulls = value > 0;
  const hasResetAction = typeof onRequestReset === "function";
  const showReset = hasPulls && hasResetAction;

  return (
    <div className={`cc-home-character-card ${hasPulls ? "is-active" : ""}`}>
      <article className="cc-character-card cc-character-card--standard">
        <div className="cc-character-card__portrait">
          <div className="cc-character-card__art cc-character-card__art--placeholder" aria-hidden="true">
            <span>{gameTheme.mark}</span>
          </div>
          {character.image ? (
            <div className="cc-character-card__art" aria-hidden="true">
              <CharacterImage src={character.image} game={character.game} slug={character.slug} alt="" />
            </div>
          ) : null}
          <div className="cc-character-card__overlay">
            <div className="cc-character-card__name">
              <CharacterName character={character} gameTheme={gameTheme} />
            </div>
            <div className="cc-character-counter-rail cc-character-counter-rail--overlay">
              <ScoreStepper value={value} onChange={changeCharacter} canEditValue={canEditValue} ariaLabel={translate("Bộ đếm {}", character.name)} feedbackSound={counterFeedbackSound} className={value > 0 ? "has-pulls" : ""} />
            </div>
          </div>
        </div>

        {hasResetAction ? (
          <button
            type="button"
            className="cc-character-reset"
            disabled={!showReset}
            onClick={resetCharacter}
            title={translate("Đặt lại bộ đếm của {}", character.name)}
            aria-label={translate("Đặt lại bộ đếm của {}", character.name)}
          >
            <svg viewBox="0 0 24 24" className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
            </svg>
          </button>
        ) : null}
      </article>
    </div>
  );
}

export const MemoStandardCharacterCard = memo(StandardCharacterCard);
