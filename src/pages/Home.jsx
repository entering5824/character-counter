import { Link } from "react-router-dom";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import BorderGlow from "../components/BorderGlow.jsx";
import ObsOnboarding from "../components/ObsOnboarding.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import Toast from "../components/Toast.jsx";
import EmptyState from "../components/EmptyState.jsx";
import { buildObsPath } from "../lib/obsUrl.js";
import { getGameUiMeta } from "../lib/gameUi.js";
import {
  clearPullHistory,
  exportCounterData,
  pushPullHistory,
  readDashboardDensity,
  readPullHistory,
  readObsPresets,
  writeDashboardDensity,
} from "../lib/localFeatures.js";

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';


function formatHistoryEntry(entry) {
  if (entry.type === "score") return `${entry.key}: ${entry.before} → ${entry.after}`;
  if (entry.type === "restore") return "Khôi phục từ lịch sử";
  if (entry.type === "undo") return "Hoàn tác";
  return "Đặt lại bộ đếm";
}

function hasRestoreSnapshot(entry) {
  return Boolean(entry?.restoreScores && typeof entry.restoreScores === "object");
}

function DrawerButton({ children, className = "", ...props }) {
  return (
    <button
      type="button"
      className={`cc-button-minimal rounded-xl px-3 py-2 text-left text-xs font-semibold text-zinc-300 disabled:cursor-not-allowed disabled:opacity-40 ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export default function Home() {
  const { user, isAdmin } = useAuth();
  const { gameId, gameConfig } = useGame();
  const catalog = createGameCatalog(gameId);
  const gameMeta = getGameUiMeta(gameId);
  const availableCharacters = catalog.availableCharacters;
  const defaultSelected = catalog.defaultSelected;
  const [selected] = useSelectedCharacters(gameId);
  const [scores, setScores] = useScores(gameId);
  const storageScope = useMemo(() => ({ owner: user?.username, game: gameId }), [gameId, user?.username]);
  const [history, setHistory] = useState(() => readPullHistory(storageScope));
  const [undoSnapshot, setUndoSnapshot] = useState(null);
  const [density, setDensity] = useState(() => readDashboardDensity(user?.username));
  const [confirmReset, setConfirmReset] = useState(null);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);
  const [toast, setToast] = useState(null);
  const drawerCloseRef = useRef(null);
  const dismissToast = useCallback(() => setToast(null), []);
  const notify = useCallback((message, tone = "success") => setToast({ id: Date.now(), message, tone }), []);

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

  useEffect(() => {
    setHistory(readPullHistory(storageScope));
  }, [storageScope]);

  useEffect(() => {
    document.body.classList.remove("cc-density-compact", "cc-density-comfortable", "cc-density-spacious");
    document.body.classList.add(`cc-density-${density}`);
    writeDashboardDensity(user?.username, density);
  }, [density, user?.username]);

  useEffect(() => {
    if (!toolsOpen) return undefined;
    const previousFocus = document.activeElement;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setToolsOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const drawer = document.querySelector(".cc-tool-drawer");
      const items = [...(drawer?.querySelectorAll(FOCUSABLE) ?? [])];
      if (!items.length) return;
      const first = items[0];
      const last = items.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    drawerCloseRef.current?.focus();
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      previousFocus?.focus?.();
    };
  }, [toolsOpen]);

  const recordHistory = useCallback((entry) => {
    setHistory(pushPullHistory(storageScope, entry));
  }, [storageScope]);

  const updateScore = useCallback((key, delta) => {
    setScores((prev) => {
      const before = Number(prev[key] ?? 0);
      const next = applyScoreDelta(gameId, prev, key, delta);
      const after = Number(next[key] ?? 0);
      if (after !== before) {
        setUndoSnapshot({ type: "score", scores: prev, label: key });
        recordHistory({ type: "score", key, delta, before, after, restoreScores: prev });
      }
      return next;
    });
  }, [gameId, recordHistory, setScores]);

  const equipmentKey = (id) => `eq:${id}`;

  const getEquipmentKeys = () => {
    const selectedEquipmentKeys = limitedChars
      .map((c) => getDefaultEquipmentForCharacter(gameId, c.name))
      .filter((equipment) => equipment?.id)
      .map((equipment) => equipmentKey(equipment.id));
    const existingEquipmentKeys = Object.keys(scores).filter((key) => key.startsWith("eq:"));
    return Array.from(new Set([...selectedEquipmentKeys, ...existingEquipmentKeys]));
  };

  const performReset = (keys) => {
    setScores((prev) => {
      const next = { ...prev };
      setUndoSnapshot({ type: "reset", scores: prev, label: `${keys.length} bộ đếm` });
      for (const k of keys) next[k] = 0;
      recordHistory({ type: "reset", keys, before: keys.reduce((acc, key) => ({ ...acc, [key]: prev[key] ?? 0 }), {}), restoreScores: prev });
      return next;
    });
    setConfirmReset(null);
  };

  const resetKeys = (keys, label = `${keys.length} bộ đếm`) => {
    if (!keys.length) return;
    setConfirmReset({ keys, label });
  };

  const undoLastChange = useCallback(() => {
    if (!undoSnapshot?.scores) return;
    setScores(undoSnapshot.scores);
    recordHistory({ type: "undo", label: undoSnapshot.label });
    setUndoSnapshot(null);
  }, [recordHistory, setScores, undoSnapshot]);

  const restoreHistoryEntry = useCallback((entry) => {
    if (!hasRestoreSnapshot(entry)) return;
    setScores(entry.restoreScores);
    setUndoSnapshot({ type: "restore", scores, label: "lịch sử" });
    recordHistory({ type: "restore", label: formatHistoryEntry(entry), restoreScores: scores });
    notify("Đã khôi phục từ lịch sử.");
  }, [notify, recordHistory, scores, setScores]);

  const exportData = () => {
    const payload = exportCounterData(storageScope, { selected, scores, history, sessions: [], obsPresets: readObsPresets(storageScope) });
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `counter-data-${gameId}-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    notify("Đã xuất file JSON.");
  };

  const { wins, loses, matches, winRate } = useMemo(() => {
    const manualWins = Number(scores.win ?? 0);
    const manualLoses = Number(scores.lose ?? 0);
    const manualMatches = manualWins + manualLoses;
    return {
      wins: manualWins,
      loses: manualLoses,
      matches: manualMatches,
      winRate: manualMatches ? Math.round((manualWins / manualMatches) * 100) : 0,
    };
  }, [scores]);

  useEffect(() => {
    const onKeyDown = (event) => {
      const target = event.target;
      if (target instanceof HTMLElement && (target.matches("input, textarea, select, button, [contenteditable='true']") || target.isContentEditable)) return;
      if (event.ctrlKey || event.metaKey) return;
      if (event.key.toLowerCase() === "w") updateScore("win", 1);
      if (event.key.toLowerCase() === "l") updateScore("lose", 1);
      if (event.key.toLowerCase() === "z") undoLastChange();
      if (event.key.toLowerCase() === "d") setDensity((current) => current === "compact" ? "comfortable" : current === "comfortable" ? "spacious" : "compact");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [updateScore, undoLastChange]);

  const scoreTiles = [
    { key: "win", label: "Win", value: wins, tone: "text-emerald-100" },
    { key: "lose", label: "Lose", value: loses, tone: "text-rose-100" },
    { key: "noDoi", label: "X2", value: scores.noDoi ?? 0, tone: "text-cyan-100" },
    { key: "noBa", label: "X3", value: scores.noBa ?? 0, tone: "text-violet-100" },
  ];

  return (
    <>
      <ObsOnboarding
        gameId={gameId}
        gameLabel={gameConfig.label}
        username={user?.username}
        canConfigure={isAdmin}
      />
      <PageLayout
        isHome
        actions={(
          <>
            <GameSwitcher compact />
            <button
              type="button"
              className="cc-button-minimal rounded-full px-3 py-1.5 text-sm font-black text-zinc-200"
              onClick={() => setToolsOpen(true)}
              aria-label="Mở công cụ bảng điều khiển"
            >
              …
            </button>
            {isAdmin ? (
              <details className="group relative">
                <summary className="cc-button-minimal cursor-pointer list-none whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold text-zinc-300 transition hover:text-white">Quản lý <span aria-hidden="true">⌄</span></summary>
                <div className="cc-panel absolute right-0 top-9 z-50 grid min-w-44 gap-1 rounded-2xl p-2 shadow-[var(--cc-shadow-lg)]">
                  <Link to="/admin/analytics" className="rounded-xl px-3 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/5 hover:text-white">Thống kê</Link>
                  <Link to={`/setting/${gameId}`} className="rounded-xl px-3 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/5 hover:text-white">Cài đặt</Link>
                  <Link to={`/obs-builder/${gameId}`} className="rounded-xl px-3 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/5 hover:text-white">Preset OBS</Link>
                </div>
              </details>
            ) : null}
            <Link
              to={buildObsPath(gameId, { owner: user?.username })}
              className="cc-button-accent whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold transition hover:brightness-110"
            >
              Overlay OBS
            </Link>
          </>
        )}
      >
        <section className="cc-home-reset-panel" aria-label="Đặt lại bộ đếm nhanh">
          <div className="cc-home-reset-panel__copy">
            <span className="cc-home-reset-bar__label">Reset nhanh</span>
            <strong>Đặt lại counter ngay tại Home</strong>
            <span>Reset All / Limit / Unlimit đặt ngay tại Home, có xác nhận và có thể hoàn tác.</span>
          </div>
          <div className="cc-home-reset-panel__actions">
            <button type="button" className="cc-home-reset-action cc-home-reset-action--danger" onClick={() => resetKeys([
              "win", "lose", "noDoi", "noBa",
              ...availableCharacters.map((c) => c.name),
              ...getEquipmentKeys(),
            ], "toàn bộ bộ đếm")}>Reset All</button>
            <button type="button" className="cc-home-reset-action" onClick={() => resetKeys([
              ...availableCharacters.filter((c) => !defaultSelected.includes(c.name)).map((c) => c.name),
              ...getEquipmentKeys(),
            ], "nhân vật giới hạn và trang bị")} disabled={limitedChars.length === 0}>Reset Limit</button>
            <button type="button" className="cc-home-reset-action" onClick={() => resetKeys(defaultSelected, "nhân vật thường")} disabled={defaultSelected.length === 0}>Reset Unlimit</button>
          </div>
        </section>
        <div className="cc-dashboard-grid">
        <section className="cc-dashboard-column cc-dashboard-column--main" aria-label="Đếm chính">
          <div className="cc-dashboard-heading">
            <div>
              <SectionTitle>Đếm chính</SectionTitle>
              <p className="cc-dashboard-kicker">{gameConfig.label} · {user?.username ?? "Khách"}</p>
            </div>
            <div className="cc-pill">{winRate}% · {matches} trận</div>
          </div>
          <div className="cc-main-counter-stack">
            {scoreTiles.map((item) => (
              <div key={item.key} className={`cc-main-counter-card cc-main-counter-card--${item.key}`}>
                <div className="cc-main-counter-card__header">
                  <span className={`cc-main-counter-card__label ${item.tone}`}>{item.label}</span>
                  <span className="cc-main-counter-card__value">{item.value}</span>
                </div>
                <Counter size="large" value={item.value} onChange={(d) => updateScore(item.key, d)} ariaLabel={item.label} />
              </div>
            ))}
          </div>
        </section>

        <section className="cc-dashboard-column cc-dashboard-column--limited">
          <div className="cc-dashboard-heading">
            <div>
              <SectionTitle>Nhân vật giới hạn</SectionTitle>
              <p className="cc-dashboard-kicker">Nhân vật và {gameConfig.equipmentLabel.toLowerCase()}</p>
            </div>
          </div>

          {availableCharacters.length === 0 ? (
            <EmptyState
              type="empty"
              title={`Chưa có dữ liệu cho ${gameConfig.label}`}
              description="Hãy thêm ảnh vào thư mục dữ liệu của game rồi chạy lại trình tạo danh sách."
            />
          ) : selectedChars.length === 0 ? (
            <EmptyState
              type="empty"
              title="Chưa chọn nhân vật"
              description={isAdmin ? "Vào Cài đặt để chọn nhân vật cần theo dõi." : "Hiện chưa có nhân vật nào được chọn."}
              action={isAdmin ? (
                <Link
                  to={`/setting/${gameId}`}
                  className="cc-button-accent inline-flex items-center justify-center rounded-full px-6 py-3 text-sm font-semibold active:scale-95"
                >
                  Mở Cài đặt
                </Link>
              ) : null}
            />
          ) : (
            <>
                {limitedChars.length === 0 ? (
                  <EmptyState type="empty" title="Chưa chọn nhân vật giới hạn" description="Nhân vật giới hạn sẽ xuất hiện sau khi được chọn theo dõi." compact />
                ) : (
                  <div className="cc-limited-grid">
                    {limitedChars.map((c) => {
                      const equipment = getDefaultEquipmentForCharacter(gameId, c.name);
                      const charValue = scores[c.name] ?? 0;
                      const equipmentValue = equipment ? (scores[equipmentKey(equipment.id)] ?? 0) : 0;

                      return (
                        <BorderGlow
                          key={c.name}
                          className="cc-home-character-glow"
                          backgroundColor="transparent"
                          borderRadius={22}
                          glowRadius={42}
                          glowIntensity={0.75}
                          glowColor={gameMeta.glowHsl}
                          colors={[gameMeta.accent, gameMeta.accent2, "#ffffff"]}
                          fillOpacity={0.22}
                        >
                        <Card
                          variant="limited"
                          className="group flex h-full flex-col gap-3 p-3 transition-all duration-200 max-sm:hover:translate-y-0"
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
                                className="line-clamp-2 text-center text-[13px] font-extrabold cc-rare-name hover:underline"
                              >
                                {c.name}
                              </Link>
                            ) : (
                              <span className="line-clamp-2 text-center text-[13px] font-extrabold cc-rare-name">{c.name}</span>
                            )}
                          </div>

                          <div className="mx-auto w-[140px]">
                            <Counter value={charValue} onChange={(d) => updateScore(c.name, d)} ariaLabel={`Bộ đếm ${c.name}`} />
                          </div>

                          {equipment ? (
                            <div className="cc-equipment-slot" title={`${gameConfig.equipmentLabel}: ${equipment.label}`}>
                              <div className="mb-2 truncate text-center text-xs font-semibold text-slate-300">{equipment.label}</div>
                              <div className="mx-auto w-[124px]">
                                <Counter value={equipmentValue} onChange={(d) => updateScore(equipmentKey(equipment.id), d)} ariaLabel={`${gameConfig.equipmentLabel} ${equipment.label}`} />
                              </div>
                            </div>
                          ) : (
                            <div className="cc-equipment-slot cc-equipment-slot--empty" aria-label={`Chưa có ${gameConfig.equipmentLabel} liên kết`}>
                              <span>Chưa liên kết {gameConfig.equipmentLabel.toLowerCase()}</span>
                            </div>
                          )}
                        </Card>
                        </BorderGlow>
                      );
                    })}
                  </div>
                )}
            </>
          )}
        </section>

        <section className="cc-dashboard-column cc-dashboard-column--standard">
          <div className="cc-dashboard-heading">
            <div>
              <SectionTitle>Nhân vật thường</SectionTitle>
              <p className="cc-dashboard-kicker">{standardChars.length} nhân vật đang theo dõi</p>
            </div>
          </div>
                {standardChars.length === 0 ? (
                  <EmptyState type="empty" title="Chưa chọn nhân vật thường" description="Nhân vật thường sẽ xuất hiện sau khi được chọn theo dõi." compact />
                ) : (
                  <div className="cc-standard-grid">
                    {standardChars.map((c) => {
                      const charValue = scores[c.name] ?? 0;
                      return (
                        <BorderGlow
                          key={c.name}
                          className="cc-home-character-glow"
                          backgroundColor="transparent"
                          borderRadius={22}
                          glowRadius={34}
                          glowIntensity={0.56}
                          glowColor={gameMeta.glowHsl}
                          colors={[gameMeta.accent, gameMeta.accent2, "#ffffff"]}
                          fillOpacity={0.13}
                        >
                        <Card
                          variant="standard"
                          className="flex h-full flex-col gap-2 p-3 transition-colors"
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
                            <Counter value={charValue} onChange={(d) => updateScore(c.name, d)} ariaLabel={`Bộ đếm ${c.name}`} />
                          </div>
                          <button
                            type="button"
                            className="cc-button-minimal mt-1 rounded-xl px-3 py-2 text-xs font-semibold text-slate-300"
                            onClick={() => resetKeys([c.name])}
                          >
                            Đặt lại
                          </button>
                        </Card>
                        </BorderGlow>
                      );
                    })}
                  </div>
                )}
        </section>
        </div>
      </PageLayout>

      {toolsOpen ? (
        <>
          <button type="button" className="cc-tool-drawer-scrim" aria-label="Đóng công cụ bảng điều khiển" onClick={() => setToolsOpen(false)} />
          <aside className="cc-tool-drawer" role="dialog" aria-modal="true" aria-labelledby="dashboard-tools-title">
            <div className="cc-tool-drawer__body">
              <div className="mb-5 flex items-start justify-between gap-3">
                <div>
                  <div id="dashboard-tools-title" className="text-sm font-black uppercase tracking-[0.14em] text-white/55">Công cụ bảng điều khiển</div>
                  <p className="mt-1 text-xs leading-5 text-zinc-500">Tùy chỉnh mật độ, xuất dữ liệu và xem lịch sử thao tác. Reset nhóm counter đã được đưa ra Home.</p>
                </div>
                <button ref={drawerCloseRef} type="button" className="cc-button-minimal rounded-full px-3 py-1 text-sm font-black text-zinc-300" onClick={() => setToolsOpen(false)} aria-label="Đóng công cụ bảng điều khiển">×</button>
              </div>

              <div className="space-y-5">
                <div>
                  <SectionTitle>Dữ liệu</SectionTitle>
                  <div className="mt-3 grid gap-2">
                    <button
                      type="button"
                      className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-2 text-left text-xs font-semibold text-emerald-100 hover:bg-emerald-500/15 disabled:opacity-40"
                      onClick={undoLastChange}
                      disabled={!undoSnapshot}
                    >
                      Hoàn tác thao tác gần nhất
                    </button>
                    <DrawerButton onClick={exportData}>Xuất JSON</DrawerButton>
                  </div>
                </div>

                <div>
                  <SectionTitle>Mật độ hiển thị</SectionTitle>
                  <div className="mt-3 grid grid-cols-3 gap-1 rounded-xl border border-white/[0.06] bg-white/[0.03] p-1">
                    {["compact", "comfortable", "spacious"].map((item) => (
                      <button
                        key={item}
                        type="button"
                        className={`rounded-lg py-1.5 text-[10px] font-semibold transition ${
                          density === item ? "bg-white/[0.08] text-white" : "text-zinc-500 hover:text-zinc-300"
                        }`}
                        onClick={() => { setDensity(item); notify(`Mật độ: ${item === "compact" ? "nhỏ" : item === "comfortable" ? "vừa" : "rộng"}`); }}
                      >
                        {item === "compact" ? "Nhỏ" : item === "comfortable" ? "Vừa" : "Rộng"}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <SectionTitle>Phím tắt</SectionTitle>
                  <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-2xl border border-white/[0.06] bg-white/[0.025] p-4 text-xs text-zinc-400">
                    <dt><kbd className="rounded border border-slate-600 bg-black/30 px-2 py-1 font-mono text-white">W</kbd></dt><dd>Tăng WIN</dd>
                    <dt><kbd className="rounded border border-slate-600 bg-black/30 px-2 py-1 font-mono text-white">L</kbd></dt><dd>Tăng LOSE</dd>
                    <dt><kbd className="rounded border border-slate-600 bg-black/30 px-2 py-1 font-mono text-white">Z</kbd></dt><dd>Hoàn tác</dd>
                    <dt><kbd className="rounded border border-slate-600 bg-black/30 px-2 py-1 font-mono text-white">D</kbd></dt><dd>Đổi mật độ hiển thị</dd>
                  </dl>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-3">
                    <SectionTitle>Lịch sử</SectionTitle>
                    <button type="button" className="text-[10px] font-semibold text-zinc-500 hover:text-zinc-300" onClick={() => setConfirmClearHistory(true)}>Xóa</button>
                  </div>
                  <div className="mt-3 max-h-56 space-y-2 overflow-auto pr-1">
                    {history.slice(0, 10).map((entry, index) => {
                      const canRestore = hasRestoreSnapshot(entry);
                      const content = (
                        <>
                          <div className="flex items-start justify-between gap-3">
                            <div className="font-semibold text-zinc-200">{formatHistoryEntry(entry)}</div>
                            {canRestore ? <span className="cc-history-restore-badge">Khôi phục</span> : null}
                          </div>
                          <div className="mt-0.5 text-[10px] text-zinc-500">{new Date(entry.ts).toLocaleString("vi-VN")}</div>
                        </>
                      );
                      const className = `cc-history-entry ${index > 0 ? "is-older" : "is-latest"} ${canRestore ? "is-restorable" : ""}`;
                      return canRestore ? (
                        <button
                          key={entry.id}
                          type="button"
                          className={className}
                          onClick={() => restoreHistoryEntry(entry)}
                          aria-label={`Khôi phục lịch sử: ${formatHistoryEntry(entry)}`}
                        >
                          {content}
                        </button>
                      ) : (
                        <div key={entry.id} className={className} aria-label="Dòng lịch sử chỉ để xem">
                          {content}
                        </div>
                      );
                    })}
                    {history.length === 0 ? <div className="text-xs text-zinc-500 px-1">Chưa có lịch sử thao tác.</div> : null}
                  </div>
                </div>

                <div className="grid gap-2 border-t border-white/[0.06] pt-4">
                  <DrawerButton disabled={!user?.username} onClick={() => { if (user?.username) window.open(`/u/${encodeURIComponent(user.username)}`, "_blank"); }}>
                    Hồ sơ công khai
                  </DrawerButton>
                  {isAdmin ? <DrawerButton onClick={() => window.dispatchEvent(new CustomEvent("cc:open-obs-help"))}>Mở hướng dẫn OBS</DrawerButton> : null}
                </div>
              </div>
            </div>
          </aside>
        </>
      ) : null}

      <ConfirmDialog
        open={Boolean(confirmReset)}
        title="Xác nhận đặt lại bộ đếm"
        body={`Thao tác này sẽ đặt lại ${confirmReset?.label || "các bộ đếm đã chọn"} về 0. Bạn có thể hoàn tác ngay sau khi reset.`}
        confirmLabel="Đặt lại"
        cancelLabel="Giữ nguyên"
        onCancel={() => setConfirmReset(null)}
        onConfirm={() => performReset(confirmReset?.keys || [])}
      />
      <ConfirmDialog
        open={confirmClearHistory}
        title="Xóa toàn bộ lịch sử?"
        body="Hành động này không thể hoàn tác. Các bộ đếm hiện tại sẽ không bị thay đổi."
        confirmLabel="Xóa lịch sử"
        cancelLabel="Giữ lại"
        onCancel={() => setConfirmClearHistory(false)}
        onConfirm={() => { clearPullHistory(storageScope); setHistory([]); setConfirmClearHistory(false); notify("Đã xóa lịch sử."); }}
      />
      <Toast toast={toast} onDismiss={dismissToast} />
    </>
  );
}
