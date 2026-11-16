import { memo, useCallback } from "react";
import Card from "@/shared/components/Card.jsx";
import ScoreStepper from "@/shared/components/ScoreStepper.jsx";
import IconBadge from "@/shared/components/IconBadge.jsx";

function CharacterName({ character, limited }) {
  const className = limited
    ? "line-clamp-2 min-w-0 text-[14px] font-extrabold leading-tight cc-rare-name"
    : "line-clamp-2 min-w-0 text-[14px] font-extrabold leading-tight text-white/90";
  return <span className={className} title={character.name}>{character.name}</span>;
}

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

function CharacterCounterCard({
  character,
  variant,
  value,
  equipment = null,
  equipmentLabel = "",
  equipmentValue = 0,
  onCharacterChange,
  onEquipmentChange,
  onRequestReset,
  counterFeedbackSound = false,
}) {
  const limited = variant === "limited";
  const hasPulls = value > 0 || equipmentValue > 0;
  const hasResetAction = typeof onRequestReset === "function";
  const showReset = hasPulls && hasResetAction;
  const displayEquipmentLabel = equipment ? formatEquipmentLabel(equipment.label) : "";

  return (
    <div className={`cc-home-character-card ${hasPulls ? "is-active" : ""}`}>
      <Card
        character
        variant={variant}
        className={[
          "relative flex flex-col gap-2.5 p-3 transition-all duration-200",
          limited ? "group cc-character-card--limited" : "cc-character-card--standard",
          hasPulls ? "is-active" : "",
        ].join(" ")}
      >
        <div className="cc-character-card__identity">
          <IconBadge
            src={character.image}
            alt=""
            fallbackLabel={character.name}
            game={character.game}
            slug={character.slug}
            size={limited ? 56 : 44}
            badgeSrc={equipment?.image ?? null}
            badgeSlug={equipment?.slug ?? equipment?.id ?? null}
            badgeTitle={equipment ? `${equipmentLabel}: ${displayEquipmentLabel}` : ""}
          />
          <div className="cc-character-card__copy min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className={`cc-character-card__pool-badge cc-character-card__pool-badge--${variant}`}>
                {limited ? "★ 5 sao" : null}
              </span>
              {value > 0 ? (
                <span className="cc-character-card__count-badge" title="Số lần đã nổ">
                  ×{value}
                </span>
              ) : null}
            </div>
            <CharacterName character={character} limited={limited} />
          </div>
        </div>

        <div className="cc-character-counter-rail">
          <ScoreStepper
            value={value}
            onChange={onCharacterChange}
            ariaLabel={`Bộ đếm ${character.name}`}
            feedbackSound={counterFeedbackSound}
          />
        </div>

        {equipment ? (
          <div
            className="cc-equipment-slot"
            title={`${equipmentLabel}: ${displayEquipmentLabel}`}
            aria-label={`${equipmentLabel}: ${displayEquipmentLabel}`}
          >
            <div className="cc-equipment-slot__header">
              <div className="cc-equipment-slot__label-group">
                <span className="cc-equipment-slot__tag cc-equipment-slot__icon-label" title={equipmentLabel || "Trang bị"} aria-label={equipmentLabel || "Trang bị"}>
                  <span aria-hidden="true">◇</span>
                </span>
                <span className="cc-equipment-slot__name" title={displayEquipmentLabel}>
                  {displayEquipmentLabel}
                </span>
              </div>
              {equipmentValue > 0 ? (
                <span className="cc-equipment-slot__count-badge">×{equipmentValue}</span>
              ) : null}
            </div>
            <div className="cc-equipment-slot__counter">
              <ScoreStepper
                className="cc-score-stepper--equipment"
                value={equipmentValue}
                onChange={onEquipmentChange}
                ariaLabel={`${equipmentLabel} ${equipment.label}`}
                feedbackSound={counterFeedbackSound}
              />
            </div>
          </div>
        ) : limited ? (
          <div className="cc-equipment-slot cc-equipment-slot--empty" aria-label={`Chưa có ${equipmentLabel} liên kết`}>
            <span>Chưa liên kết {equipmentLabel.toLowerCase()}</span>
          </div>
        ) : null}

        {hasResetAction ? (
          <button
            type="button"
            className={`cc-character-reset ${showReset ? "" : "is-empty"}`}
            disabled={!showReset}
            aria-hidden={!showReset}
            tabIndex={showReset ? undefined : -1}
            onClick={onRequestReset}
            title={`Đặt lại bộ đếm của ${character.name}`}
          >
            <svg viewBox="0 0 24 24" className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
            </svg>
            <span>Đặt lại</span>
          </button>
        ) : null}
      </Card>
    </div>
  );
}

function LimitedCharacterCard({
  character,
  equipment,
  equipmentLabel,
  characterValue,
  equipmentValue,
  onScoreChange,
  onRequestReset,
  counterFeedbackSound,
}) {
  const scoreKey = characterKey(character);
  const changeCharacter = useCallback((delta) => onScoreChange(scoreKey, delta), [scoreKey, onScoreChange]);
  const equipmentKey = equipment?.id ? `eq:${equipment.id}` : null;
  const changeEquipment = useCallback((delta) => {
    if (equipmentKey) onScoreChange(equipmentKey, delta);
  }, [equipmentKey, onScoreChange]);
  const resetCharacter = useCallback(() => onRequestReset([scoreKey, equipmentKey].filter(Boolean), equipmentKey ? `${character.name} và ${equipmentLabel.toLowerCase()}` : character.name), [scoreKey, equipmentKey, character.name, equipmentLabel, onRequestReset]);
  return (
    <CharacterCounterCard
      character={character}
      variant="limited"
      value={characterValue}
      equipment={equipment}
      equipmentLabel={equipmentLabel}
      equipmentValue={equipmentValue}
      onCharacterChange={changeCharacter}
      onEquipmentChange={changeEquipment}
      onRequestReset={resetCharacter}
      counterFeedbackSound={counterFeedbackSound}
    />
  );
}

function StandardCharacterCard({
  character,
  value,
  onScoreChange,
  onRequestReset,
  counterFeedbackSound,
}) {
  const scoreKey = characterKey(character);
  const changeCharacter = useCallback((delta) => onScoreChange(scoreKey, delta), [scoreKey, onScoreChange]);
  const resetCharacter = useCallback(() => onRequestReset([scoreKey], character.name), [scoreKey, character.name, onRequestReset]);
  return (
    <CharacterCounterCard
      character={character}
      variant="standard"
      value={value}
      onCharacterChange={changeCharacter}
      onRequestReset={resetCharacter}
      counterFeedbackSound={counterFeedbackSound}
    />
  );
}

export const MemoLimitedCharacterCard = memo(LimitedCharacterCard);
export const MemoStandardCharacterCard = memo(StandardCharacterCard);
