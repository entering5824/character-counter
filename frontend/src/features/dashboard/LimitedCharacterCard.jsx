import { translate } from "../../shared/i18n/language.js";
import { memo, useCallback } from "react";
import ScoreStepper from "@/shared/components/ScoreStepper.jsx";
import { CharacterImage, EquipmentImage } from "@/shared/components/AssetImage.jsx";
import { getCharacterElementSymbol, getGameUiMeta } from "@/shared/lib/games/ui.js";

function characterKey(character) {
  return character?.slug || character?.name || "";
}

function formatEquipmentLabel(label = "") {
  const normalized = String(label).trim();
  if (!normalized) return "";
  if (!/[-_]/.test(normalized)) return normalized;
  return normalized
    .replace(/\.[a-z0-9]+$/i, "")
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toLocaleUpperCase("vi") + part.slice(1))
    .join(" ");
}

function LimitedCharacterName({ character, gameTheme }) {
  const symbol = getCharacterElementSymbol(gameTheme, character);
  const elementName =
    character.element ??
    character.elementType ??
    character.attribute ??
    character.vision ??
    character.combatType ??
    character.damageType;

  return (
    <span className="cc-limited-card__name-text cc-rare-name" title={character.name}>
      {symbol ? (
        <span className="cc-character-element cc-limited-card__element" aria-label={elementName}>
          {symbol}
        </span>
      ) : null}
      {character.name}
    </span>
  );
}

function LimitedCharacterCard({
  character,
  equipment = null,
  equipmentLabel = "",
  characterValue = 0,
  equipmentValue = 0,
  onScoreChange,
  canEditValue,
  onRequestReset,
  counterFeedbackSound = false,
}) {
  const scoreKey = characterKey(character);
  const equipmentKey = equipment?.id ? `eq:${equipment.id}` : null;
  const gameTheme = getGameUiMeta(character.game);
  const hasPulls = characterValue > 0 || equipmentValue > 0;
  const hasResetAction = typeof onRequestReset === "function";
  const showReset = hasPulls && hasResetAction;
  const displayEquipmentLabel = equipment ? formatEquipmentLabel(equipment.label) : "";

  const handleCharacterChange = useCallback(
    (delta) => onScoreChange(scoreKey, delta),
    [scoreKey, onScoreChange],
  );

  const handleEquipmentChange = useCallback(
    (delta) => {
      if (equipmentKey) onScoreChange(equipmentKey, delta);
    },
    [equipmentKey, onScoreChange],
  );

  const handleReset = useCallback(
    () =>
      onRequestReset(
        [scoreKey, equipmentKey].filter(Boolean),
        equipmentKey ? translate("{} và {}", character.name, equipmentLabel.toLowerCase()) : character.name,
        Number(characterValue !== 0) + Number(Boolean(equipmentKey) && equipmentValue !== 0),
      ),
    [scoreKey, equipmentKey, character.name, equipmentLabel, onRequestReset, characterValue, equipmentValue],
  );

  return (
    <div className={`cc-home-character-card ${hasPulls ? "is-active" : ""}`}>
      <article className="cc-character-card cc-limited-card">
        <div className="cc-character-card__portrait cc-limited-card__portrait">
          <div
            className="cc-character-card__art cc-character-card__art--placeholder cc-limited-card__placeholder"
            aria-hidden="true"
          >
            <span>{gameTheme.mark}</span>
          </div>
          {character.image ? (
            <div className="cc-character-card__art cc-limited-card__art" aria-hidden="true">
              <CharacterImage src={character.image} game={character.game} slug={character.slug} alt="" />
            </div>
          ) : null}
          <div className="cc-limited-card__scrim" aria-hidden="true" />
          <div className="cc-limited-card__identity">
            <div className="cc-limited-card__name">
              <LimitedCharacterName character={character} gameTheme={gameTheme} />
            </div>
          </div>
        </div>

        <div className="cc-limited-card__counter">
          <ScoreStepper
            value={characterValue}
            onChange={handleCharacterChange}
            canEditValue={canEditValue}
            ariaLabel={translate("Bộ đếm {}", character.name)}
            feedbackSound={counterFeedbackSound}
            className={`cc-limited-card__stepper ${characterValue > 0 ? "has-pulls" : ""}`.trim()}
          />
        </div>

        <div className="cc-limited-card__divider" aria-hidden="true" />

        {equipment ? (
          <div
            className="cc-limited-card__equipment"
            title={`${equipmentLabel}: ${displayEquipmentLabel}`}
            aria-label={`${equipmentLabel}: ${displayEquipmentLabel}`}
          >
            <div className="cc-limited-card__equipment-icon">
              {equipment.image ? (
                <EquipmentImage
                  src={equipment.image}
                  game={character.game}
                  slug={equipment.slug ?? equipment.id}
                  alt=""
                  className="cc-limited-card__equipment-img"
                />
              ) : (
                <span className="cc-limited-card__equipment-fallback" aria-hidden="true">
                  {equipmentLabel.slice(0, 1) || "✦"}
                </span>
              )}
            </div>
            <div className="cc-limited-card__equipment-content">
              <span className="cc-equipment-slot__name cc-limited-card__equipment-label">
                {equipmentLabel}
              </span>
              <div className="cc-limited-card__equipment-controls">
                <ScoreStepper
                  value={equipmentValue}
                  onChange={handleEquipmentChange}
                  canEditValue={canEditValue}
                  ariaLabel={`${equipmentLabel} ${equipment.label}`}
                  feedbackSound={counterFeedbackSound}
                  className={`cc-score-stepper--equipment cc-limited-card__equipment-stepper ${equipmentValue > 0 ? "has-pulls" : ""}`.trim()}
                />
              </div>
            </div>
          </div>
        ) : (
          <div
            className="cc-equipment-slot--empty cc-limited-card__equipment-empty"
            aria-label={translate("Chưa có {} liên kết", equipmentLabel)}
          >
            <span>{translate("Chưa liên kết")} {equipmentLabel.toLowerCase()}</span>
          </div>
        )}

        {hasResetAction ? (
          <button
            type="button"
            className="cc-limited-card__reset"
            disabled={!showReset}
            onClick={handleReset}
            title={translate("Đặt lại bộ đếm của {}", character.name)}
            aria-label={translate("Đặt lại bộ đếm của {}", character.name)}
          >
            <svg
              viewBox="0 0 24 24"
              className="w-3.5 h-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
            </svg>
          </button>
        ) : null}
      </article>
    </div>
  );
}

export const MemoLimitedCharacterCard = memo(LimitedCharacterCard);
export default MemoLimitedCharacterCard;
