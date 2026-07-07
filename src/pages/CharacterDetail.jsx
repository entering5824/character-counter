import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { useScores } from "../lib/hooks.js";
import { createGameCatalog, getDefaultEquipmentForCharacter } from "../lib/constants.js";
import { applyScoreDelta } from "../lib/scoreUtils.js";
import { useGame } from "../lib/gameContext.jsx";
import PageLayout from "../components/PageLayout.jsx";
import Card from "../components/Card.jsx";
import SectionTitle from "../components/SectionTitle.jsx";
import Counter from "../components/Counter.jsx";
import ShinyText from "../components/ShinyText.jsx";

export default function CharacterDetail() {
  const { game, name } = useParams();
  const { gameId: contextGameId, setGameId } = useGame();
  const gameId = game;
  const catalog = createGameCatalog(gameId);
  const decodedName = name ? decodeURIComponent(name) : "";
  const character = catalog.availableCharacters.find((c) => c.name === decodedName);
  const isLimited = Boolean(character && !catalog.defaultSelected.includes(character.name));

  const [scores, setScores] = useScores(gameId);
  const equipment = getDefaultEquipmentForCharacter(gameId, decodedName);
  const score = scores[decodedName] ?? 0;
  const obsBuilderPath = `/obs-builder/${gameId}?focus=${encodeURIComponent(decodedName)}`;

  useEffect(() => {
    if (contextGameId !== gameId) setGameId(gameId);
  }, [contextGameId, gameId, setGameId]);

  const updateScore = (delta) => {
    setScores((prev) => applyScoreDelta(gameId, prev, decodedName, delta));
  };

  if (!character) {
    return (
      <PageLayout title="Nhân vật" subtitle={`Không tìm thấy · ${catalog.config.label}`}>
        <div className="max-w-2xl">
          <Card variant={isLimited ? "limited" : "standard"} className="cc-panel-strong p-7">
            <SectionTitle>Không tìm thấy nhân vật</SectionTitle>
            <Link
              to="/"
              className="cc-button-accent inline-flex items-center justify-center rounded-full px-4 py-2 text-sm font-extrabold text-white"
            >
              ← Trang chủ
            </Link>
          </Card>
        </div>
      </PageLayout>
    );
  }

  return (
    <PageLayout title={character.name} subtitle={`Chi tiết nhân vật · ${catalog.config.label}`} backTo="/" backLabel="← Trang chủ">
      <div className="mx-auto w-full max-w-3xl">
        <Card variant={isLimited ? "limited" : "standard"} className="cc-panel-strong p-7">
          <div className="flex flex-col items-center gap-3 text-center">
            <img src={character.image} alt="" className="h-32 w-32 rounded-full border border-white/[0.10] bg-white/[0.04] object-cover p-1.5 shadow-[0_28px_80px_rgba(0,0,0,.34)]" loading="lazy" />
            {isLimited ? (
              <ShinyText
                text={character.name}
                className="cc-display-title cc-rare-name text-3xl font-black tracking-[-0.045em]"
                color="var(--cc-game-accent)"
                shineColor="var(--cc-game-accent-2)"
                speed={4.8}
                delay={1.1}
              />
            ) : (
              <div className="cc-display-title text-3xl font-black tracking-[-0.045em] text-white">{character.name}</div>
            )}
            <Link
              to={obsBuilderPath}
              className="cc-button-accent inline-flex items-center justify-center rounded-full px-4 py-2 text-sm font-extrabold text-white"
            >
              Xem trong overlay →
            </Link>
          </div>

          <div className="mt-7 grid gap-5">
            <div>
              <SectionTitle className="mb-2">Bộ đếm</SectionTitle>
              <div className="mx-auto w-[180px]">
                <Counter value={score} onChange={updateScore} ariaLabel={`Bộ đếm ${character.name}`} />
              </div>
            </div>

            {equipment ? (
              <div className="border-t border-white/[0.06] pt-5">
                <SectionTitle className="mb-2">{catalog.config.equipmentLabel}</SectionTitle>
                <div className="cc-stat-tile flex items-center justify-between gap-3 p-3">
                  <div className="flex min-w-0 items-center gap-3">
                    {equipment.image ? (
                      <img
                        src={equipment.image}
                        alt=""
                        className="h-12 w-12 rounded-2xl border border-white/[0.07] bg-white/[0.035] object-contain p-1"
                        loading="lazy"
                      />
                    ) : (
                      <span className="h-12 w-12 rounded-2xl border border-dashed border-white/[0.08] bg-white/[0.025]" aria-hidden="true" />
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-sm font-extrabold text-white">{equipment.label}</div>
                      <div className="truncate text-[11px] font-black uppercase tracking-[0.12em] text-zinc-500">
                        Tự động từ liên kết trang bị
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </Card>
      </div>
    </PageLayout>
  );
}
