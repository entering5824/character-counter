import { Link } from "react-router-dom";
import { useMemo, useState } from "react";
import { useSelectedCharacters, useScores } from "../lib/hooks.js";
import { createGameCatalog, getDefaultEquipmentForCharacter } from "../lib/constants.js";
import { applyScoreDelta } from "../lib/scoreUtils.js";
import { useAuth } from "../lib/useAuth.js";
import { useGame } from "../lib/gameContext.jsx";
import Counter from "../components/Counter.jsx";
import PageLayout from "../components/PageLayout.jsx";
import Card from "../components/Card.jsx";
import SectionTitle from "../components/SectionTitle.jsx";
import IconBadge from "../components/IconBadge.jsx";
import GameSwitcher from "../components/GameSwitcher.jsx";
import ObsOnboarding from "../components/ObsOnboarding.jsx";
import { buildObsPath } from "../lib/obsUrl.js";

export default function Home() {
  const { user, isAdmin, poolId, setPoolId } = useAuth();
  const { gameId, gameConfig } = useGame();
  const catalog = createGameCatalog(gameId);
  const availableCharacters = catalog.availableCharacters;
  const defaultSelected = catalog.defaultSelected;
  const [selected] = useSelectedCharacters(gameId);
  const [scores, setScores] = useScores(gameId);
  const [poolDraft, setPoolDraft] = useState(poolId);

  const { selectedChars, standardChars, limitedChars } = useMemo(() => {
    const selectedSet = new Set(selected);
    const chars = availableCharacters.filter((c) => selectedSet.has(c.name));
    const byName = new Map(chars.map((c) => [c.name, c]));
    return {
      selectedChars: chars,
      standardChars: defaultSelected.map((name) => byName.get(name)).filter(Boolean),
      limitedChars: chars.filter((c) => !defaultSelected.includes(c.name)),
    };
  }, [availableCharacters, defaultSelected, selected]);

  const updateScore = (key, delta) => {
    setScores((prev) => applyScoreDelta(gameId, prev, key, delta));
  };

  const equipmentKey = (id) => `eq:${id}`;

  const getEquipmentKeys = () => {
    const selectedEquipmentKeys = limitedChars
      .map((c) => getDefaultEquipmentForCharacter(gameId, c.name))
      .filter((equipment) => equipment?.id)
      .map((equipment) => equipmentKey(equipment.id));
    const existingEquipmentKeys = Object.keys(scores).filter((key) => key.startsWith("eq:"));
    return Array.from(new Set([...selectedEquipmentKeys, ...existingEquipmentKeys]));
  };

  const resetKeys = (keys) => {
    if (!window.confirm("Reset các bộ đếm đã chọn về 0?")) return;

    setScores((prev) => {
      const next = { ...prev };

      for (const k of keys) {
        next[k] = 0;
      }

      return next;
    });
  };

  const {
    wins,
    loses,
    matches,
    winRate,
    totalCharacterCount,
    totalLimitedCount,
    totalStandardCount,
  } = useMemo(() => {
    const limitedCharacterCount = limitedChars.reduce((sum, c) => sum + Number(scores[c.name] ?? 0), 0);
    const standardCount = standardChars.reduce((sum, c) => sum + Number(scores[c.name] ?? 0), 0);
    const manualWins = Number(scores.win ?? 0);
    const manualLoses = Number(scores.lose ?? 0);
    const manualMatches = manualWins + manualLoses;

    return {
      wins: manualWins,
      loses: manualLoses,
      matches: manualMatches,
      winRate: manualMatches ? Math.round((manualWins / manualMatches) * 100) : 0,
      totalCharacterCount: limitedCharacterCount + standardCount,
      totalLimitedCount: limitedCharacterCount,
      totalStandardCount: standardCount,
    };
  }, [limitedChars, scores, standardChars]);
  return (
    <>
      <ObsOnboarding
        gameId={gameId}
        gameLabel={gameConfig.label}
        username={user?.username}
        poolId={poolId}
        canConfigure={isAdmin}
      />
      <PageLayout
      title="Character Counter"
      subtitle="Home"
      backTo="/"
      backLabel="Home"
      actions={(
        <>
          <GameSwitcher compact />
          <Link to="/" className="whitespace-nowrap text-sm font-extrabold text-zinc-800 transition hover:text-violet-600">
            Home
          </Link>
          {isAdmin ? (
            <>
              <Link to="/admin/analytics" className="whitespace-nowrap text-sm font-extrabold text-zinc-400 transition hover:text-sky-300">
                Analytics
              </Link>
              <Link to={`/setting/${gameId}`} className="whitespace-nowrap text-sm font-extrabold text-zinc-400 transition hover:text-violet-300">
                Setting
              </Link>
            </>
          ) : null}
          <Link
            to={buildObsPath(gameId, { owner: user?.username, poolId })}
            className="whitespace-nowrap rounded-lg bg-violet-600 px-7 py-3 text-sm font-extrabold text-white shadow-[0_10px_24px_rgba(124,58,237,0.22)] transition hover:bg-violet-700"
          >
            OBS
          </Link>
        </>
      )}
    >
      <div className="grid w-full grid-cols-[380px_minmax(0,1fr)] gap-5 max-[900px]:grid-cols-1 max-[900px]:gap-4">
                <aside className="sticky top-3 self-start rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 max-[900px]:static">
          <div className="mb-3 grid gap-2 rounded-xl border border-zinc-800 bg-black/20 p-3">
            <div className="text-[11px] font-black uppercase tracking-[0.12em] text-white/50">
              Scope: {user?.username ?? "unknown"} / {poolId} / {gameId}
            </div>
            <div className="flex gap-2">
              <input
                value={poolDraft}
                onChange={(e) => setPoolDraft(e.target.value)}
                placeholder="pool id"
                className="min-w-0 flex-1 rounded-lg border border-zinc-700 bg-black/30 px-2 py-1.5 text-xs text-white outline-none focus:border-sky-400/60"
              />
              <button
                type="button"
                className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-extrabold text-white/90 hover:border-sky-400/50 hover:bg-zinc-700"
                onClick={() => {
                  setPoolId(poolDraft);
                  window.location.reload();
                }}
              >
                Switch
              </button>
            </div>
          </div>
          <SectionTitle>Global stats</SectionTitle>

          <div className="flex flex-col gap-3">
            <div className="grid place-items-center gap-1 rounded-2xl border border-sky-400/20 bg-gradient-to-b from-sky-500/15 to-transparent p-4">
              <div className="font-mono text-5xl font-black tabular-nums text-white/95">{winRate}%</div>
              <div className="text-[10px] font-black uppercase tracking-[0.18em] text-white/60">Win rate</div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {[
                { key: "win", label: "WIN", value: wins },
                { key: "lose", label: "LOSE", value: loses },
                { key: "noDoi", label: "X2", value: scores.noDoi ?? 0, secondary: true },
                { key: "noBa", label: "X3", value: scores.noBa ?? 0, secondary: true },
              ].map((it) => (
                <div
                  key={it.key}
                  className={[
                    "rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4",
                    it.secondary ? "opacity-90" : "",
                  ].join(" ")}
                >
                  <div className="mb-2 text-[11px] font-black uppercase tracking-[0.12em] text-white/70">{it.label}</div>
                  <div className="text-white/90">
                    <Counter value={it.value} onChange={(d) => updateScore(it.key, d)} ariaLabel={it.label} />
                  </div>
                </div>
              ))}
            </div>

            <div className="grid gap-4 border-t border-zinc-800 pt-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold uppercase tracking-[0.12em] text-white/50">Matches</span>
                <span className="font-mono font-black tabular-nums text-white/90">{matches}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold uppercase tracking-[0.12em] text-white/50">Total (chars)</span>
                <span className="font-mono font-black tabular-nums text-white/90">{totalCharacterCount}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold uppercase tracking-[0.12em] text-white/50">Total (limited)</span>
                <span className="font-mono font-black tabular-nums text-white/90">{totalLimitedCount}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold uppercase tracking-[0.12em] text-white/50">Total (standard)</span>
                <span className="font-mono font-black tabular-nums text-white/90">{totalStandardCount}</span>
              </div>
            </div>

            <div className="grid gap-2 border-t border-zinc-800 pt-4">
              <div className="text-[11px] font-black uppercase tracking-[0.12em] text-white/50">Quick actions</div>
              <button
                type="button"
                className="w-full rounded-xl border border-zinc-800 bg-rose-500/10 px-3 py-2 text-sm font-extrabold text-white/90 hover:bg-rose-500/15"
                onClick={() => resetKeys([
                  "win",
                  "lose",
                  "noDoi",
                  "noBa",
                  ...availableCharacters.map((c) => c.name),
                  ...getEquipmentKeys(),
                ])}
              >
                Reset all
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  className="rounded-xl border border-zinc-800 bg-black/20 px-3 py-2 text-xs font-extrabold text-white/80 hover:bg-white/5"
                  onClick={() => resetKeys(defaultSelected)}
                  disabled={defaultSelected.length === 0}
                >
                  Reset standard
                </button>
                <button
                  type="button"
                  className="rounded-xl border border-zinc-800 bg-black/20 px-3 py-2 text-xs font-extrabold text-white/80 hover:bg-white/5"
                  onClick={() => resetKeys([
                    ...availableCharacters.filter((c) => !defaultSelected.includes(c.name)).map((c) => c.name),
                    ...getEquipmentKeys(),
                  ])}
                  disabled={limitedChars.length === 0}
                >
                  Reset limited
                </button>
              </div>
            </div>

          </div>
        </aside>

        <section className="min-w-0">
          <SectionTitle>Limited</SectionTitle>

          {availableCharacters.length === 0 ? (
            <div className="max-w-xl rounded-2xl border-2 border-dashed border-violet-500/30 bg-violet-500/[0.04] px-6 py-8 text-center">
              <div className="mb-1 text-base font-black">Chưa có dữ liệu cho {gameConfig.label}</div>
              <div className="text-sm text-white/60">Hãy thêm ảnh vào thư mục asset của game rồi chạy lại generator.</div>
            </div>
          ) : selectedChars.length === 0 ? (
            <div className="max-w-xl rounded-2xl border-2 border-dashed border-zinc-700 bg-white/[0.02] px-6 py-8 text-center">
              <div className="mb-1 text-base font-black">No character selected</div>
              <div className="mb-4 text-sm text-white/60">
                {isAdmin ? "Select characters in Settings to get started." : "No selected characters available yet."}
              </div>
              {isAdmin ? (
                <Link
                  to={`/setting/${gameId}`}
                  className="inline-flex items-center justify-center rounded-xl bg-sky-500 px-6 py-3 text-sm font-extrabold text-white shadow-[0_10px_22px_rgba(56,189,248,0.18)] hover:bg-sky-600 active:scale-95"
                >
                  Go to Settings
                </Link>
              ) : null}
            </div>
          ) : (
            <div className="space-y-6">
              <div>
                {limitedChars.length === 0 ? (
                  <div className="rounded-2xl border border-zinc-800 bg-white/[0.02] p-6 text-sm text-white/60">
                    No limited characters selected.
                  </div>
                ) : (
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-4 max-[480px]:grid-cols-[repeat(auto-fill,minmax(150px,1fr))]">
                    {limitedChars.map((c) => {
                      const equipment = getDefaultEquipmentForCharacter(gameId, c.name);
                      const charValue = scores[c.name] ?? 0;
                      const equipmentValue = equipment ? (scores[equipmentKey(equipment.id)] ?? 0) : 0;

                      return (
                        <Card
                          key={c.name}
                          className="group flex h-full flex-col gap-2 p-4 transition-all duration-200 hover:-translate-y-1 hover:border-sky-400/70 hover:shadow-[0_12px_28px_rgba(56,189,248,0.12)] max-[480px]:hover:translate-y-0"
                        >
                          <div className="flex flex-col items-center gap-1.5">
                            <IconBadge
                              src={c.image}
                              alt=""
                              size={64}
                              badgeSrc={equipment?.image ?? null}
                              badgeTitle={equipment ? `${gameConfig.equipmentLabel}: ${equipment.label}` : ""}
                            />
                            {isAdmin ? (
                              <Link
                                to={`/character/${gameId}/${encodeURIComponent(c.name)}`}
                                className="line-clamp-2 text-center text-[13px] font-extrabold text-sky-200 hover:underline"
                              >
                                {c.name}
                              </Link>
                            ) : (
                              <span className="line-clamp-2 text-center text-[13px] font-extrabold text-sky-200">{c.name}</span>
                            )}
                          </div>

                          <div className="mx-auto w-[140px]">
                            <Counter value={charValue} onChange={(d) => updateScore(c.name, d)} ariaLabel={`Counter ${c.name}`} />
                          </div>

                          {equipment ? (
                            <div className="mx-auto w-[124px] opacity-80" title={`${gameConfig.equipmentLabel}: ${equipment.label}`}>
                              <Counter value={equipmentValue} onChange={(d) => updateScore(equipmentKey(equipment.id), d)} ariaLabel={`${gameConfig.equipmentLabel} ${equipment.label}`} />
                            </div>
                          ) : null}
                        </Card>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <SectionTitle className="mb-2">Standard</SectionTitle>
                {standardChars.length === 0 ? (
                  <div className="rounded-2xl border border-zinc-800 bg-white/[0.02] p-6 text-sm text-white/60">
                    No standard characters selected.
                  </div>
                ) : (
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-4 max-[480px]:grid-cols-[repeat(auto-fill,minmax(150px,1fr))]">
                    {standardChars.map((c) => {
                      const charValue = scores[c.name] ?? 0;
                      return (
                        <Card
                          key={c.name}
                          className="flex h-full flex-col gap-2 p-4 transition-colors hover:border-zinc-700"
                        >
                          <div className="flex flex-col items-center gap-1.5">
                            <IconBadge src={c.image} alt="" size={64} />
                            {isAdmin ? (
                              <Link
                                to={`/character/${gameId}/${encodeURIComponent(c.name)}`}
                                className="line-clamp-2 text-center text-[13px] font-extrabold text-white/90 hover:underline"
                              >
                                {c.name}
                              </Link>
                            ) : (
                              <span className="line-clamp-2 text-center text-[13px] font-extrabold text-white/90">{c.name}</span>
                            )}
                          </div>

                          <div className="mx-auto w-[140px]">
                            <Counter value={charValue} onChange={(d) => updateScore(c.name, d)} ariaLabel={`Counter ${c.name}`} />
                          </div>

                          <button
                            type="button"
                            className="mt-1 rounded-xl border border-zinc-800 bg-black/20 px-3 py-2 text-xs font-extrabold text-white/70 hover:bg-white/5"
                            onClick={() => resetKeys([c.name])}
                          >
                            Reset
                          </button>
                        </Card>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
      </PageLayout>
    </>
  );
}
