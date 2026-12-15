import { applyCustomMutation, customCounterId, customKey, customOperation, readCustomCounters, replaceCustomScores } from "../../../../shared/counters/customCounters.js";
import { translate } from "../../shared/i18n/language.js";
import { Link } from "react-router-dom";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Grid2X2, RotateCcw } from "lucide-react";
import { useSelectedCharacters, useScores } from "./useDashboardState.js";
import { getDefaultEquipmentForCharacter } from "@/shared/lib/games/catalog.js";
import { useCharacterCatalog } from "@/features/catalog/useCharacterCatalog.js";
import { applyScoreDelta } from "@/shared/lib/scoreUtils.js";
import { useAuth } from "@/features/auth/AuthProvider.jsx";
import { PRIVATE_CAPABILITIES } from "@/shared/lib/privateAccess.js";
import { useGame } from "@/shared/lib/games/GameContext.jsx";
import { useDashboardPreferences } from "./useDashboardPreferences.js";
import { toggleStandardSectionPreference } from "./dashboardPreferences.js";
import { useDashboardTimeline } from "./useDashboardTimeline.js";
import PageLayout from "@/features/shell/PageLayout.jsx";
import SectionTitle from "@/shared/components/SectionTitle.jsx";
import GameSwitcher from "@/shared/components/GameSwitcher.jsx";
import "./dashboard-reset.css";
import ResetDialog from "@/shared/components/ResetDialog.jsx";
import Toast from "@/shared/components/Toast.jsx";
import StateMessage from "@/shared/components/StateMessage.jsx";
import { buildObsPath } from "@/features/obs/obsUrl.js";
import ObsChoice from "@/features/obs/ObsChoice.jsx";
import MainCounterPanel from "./MainCounterPanel.jsx";
import { MemoLimitedCharacterCard, MemoStandardCharacterCard } from "./CharacterCounterCards.jsx";

function equipmentKey(id) {
  return `eq:${id}`;
}

function characterKey(character) {
  return character?.slug || character?.name || "";
}

function uniqueKeys(keys) {
  return [...new Set(keys.filter(Boolean))];
}

export default function DashboardScreen() {
  const { user, hasPrivateCapability, isAuthenticated } = useAuth();
  const canUseSettings = hasPrivateCapability(PRIVATE_CAPABILITIES.SETTINGS);
  const canViewAnalytics = hasPrivateCapability(PRIVATE_CAPABILITIES.ANALYTICS);
  const { gameId, gameConfig } = useGame();
  const { catalog, loading: catalogLoading, error: catalogError, refetch: refetchCatalog } = useCharacterCatalog(gameId);
  const availableCharacters = catalog.availableCharacters;
  const hasCachedCatalog = availableCharacters.length > 0;
  const defaultSelected = catalog.defaultSelected;
  const [selected] = useSelectedCharacters();
  const [savedScores, setScores, resetServerScores, sync] = useScores(gameId);
  const storageScope = useMemo(() => ({ owner: user?.username, game: gameId }), [gameId, user?.username]);
  const { preferences, updatePreferences } = useDashboardPreferences({ owner: user?.username, gameId });
  const standardCollapsed = preferences.collapsedSections.includes("standard");
  const showStandardCollapseHint = !standardCollapsed && !preferences.standardCollapseHintSeen;
  const toggleStandardSection = useCallback(() => {
    updatePreferences(toggleStandardSectionPreference);
  }, [updatePreferences]);
  const {
    record: recordTimelineAction,
    undo: undoTimelineAction,
    redo: redoTimelineAction,
    past,
    undoCount,
    redoCount,
  } = useDashboardTimeline({ scope: storageScope, setScores });
  const [confirmReset, setConfirmReset] = useState(null);
  const [pendingReset, setPendingReset] = useState(null);
  const resetBusy = pendingReset?.gameId === gameId;
  // Preview only. Never save provisional zeros into the offline snapshot.
  const scores = useMemo(() => {
    if (!pendingReset || pendingReset.gameId !== gameId) return savedScores;
    return { ...savedScores, ...Object.fromEntries(pendingReset.keys.map(key => [key, 0])) };
  }, [pendingReset, savedScores, gameId]);
  const [toasts, setToasts] = useState([]);
  const toastScope = `${user?.username ?? ""}:${gameId}`;
  const dismissToast = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);
  const notify = useCallback((message, tone = "success", options = {}) => {
    setToasts((current) => [
      ...current,
      { id: `${Date.now()}:${Math.random().toString(36).slice(2)}`, message, tone, ...options, scope: toastScope },
    ].slice(-3));
  }, [toastScope]);

  const { selectedChars, standardChars, limitedChars } = useMemo(() => {
    const byKey = new Map(availableCharacters.map((character) => [characterKey(character), character]));
    const chars = selected.map((key) => byKey.get(key)).filter(Boolean);
    const byName = new Map(chars.map((character) => [characterKey(character), character]));
    return {
      selectedChars: chars,
      standardChars: defaultSelected.map((name) => byName.get(name)).filter(Boolean),
      limitedChars: chars.filter((character) => !defaultSelected.includes(characterKey(character))),
    };
  }, [availableCharacters, defaultSelected, selected]);

  const limitedCharacterViews = useMemo(() => limitedChars.map((character) => ({
    character,
    equipment: character.equipment
      ? {
          id: character.equipment.slug,
          slug: character.equipment.slug,
          label: character.equipment.name,
          image: character.equipment.image,
        }
      : getDefaultEquipmentForCharacter(gameId, characterKey(character)),
  })), [gameId, limitedChars]);

  const updateScore = useCallback((key, delta) => {
    /** @type {{previous: object, next: object, meta: object} | undefined} */
    let action;
    const applied = setScores((previous) => {
      const before = Number(previous[key] ?? 0);
      const next = applyScoreDelta(gameId, previous, key, delta);
      const after = Number(next[key] ?? 0);
      if (after !== before) {
        action = { previous, next, meta: {
          type: "score",
          label: `${readCustomCounters(previous).find(row=>customKey(row)===key)?.label ?? key}: ${before} → ${after}`,
          groupKey: `score:${customCounterId(key) ?? key}`,
          meta: { key, delta: after - before },
        } };
      }
      return next;
    });
    if (applied && action) recordTimelineAction(action.previous, action.next, action.meta);
  }, [gameId, recordTimelineAction, setScores]);

  const changeCustomCounter = useCallback((kind, id, label) => {
    if (resetBusy || !sync.canEditValue) return false;
    try {
      return setScores(previous => replaceCustomScores(previous, applyCustomMutation(readCustomCounters(previous), customOperation(kind, id, label), 1)));
    } catch (error) {
      notify(translate(error.message), "error");
      return false;
    }
  }, [resetBusy, sync.canEditValue, setScores, notify]);

  const getEquipmentKeys = useCallback(() => {
    const selectedEquipmentKeys = limitedCharacterViews
      .map(({ equipment }) => equipment)
      .filter((equipment) => equipment?.id)
      .map((equipment) => equipmentKey(equipment.id));
    return uniqueKeys(selectedEquipmentKeys);
  }, [limitedCharacterViews]);

  const resetScopes = useMemo(() => {
    const mainKeys = ["win", "lose", "noDoi", "noBa"];
    if (gameId === "gi") mainKeys.push("blas");
    mainKeys.push(...readCustomCounters(scores).map(customKey));
    const limitedKeys = uniqueKeys([...limitedChars.map(characterKey), ...getEquipmentKeys()]);
    const standardKeys = standardChars.map(characterKey);
    const existingScoreKeys = Object.entries(scores)
      .filter(([key, value]) => !["standardHistory", "limitedHistory"].includes(key) && Number.isFinite(Number(value)))
      .map(([key]) => key);
    const allKeys = uniqueKeys([...mainKeys, ...limitedKeys, ...standardKeys, ...existingScoreKeys]);
    const makeScope = (id, label, keys) => ({
      id,
      label,
      keys,
      affectedCount: keys.reduce((count, key) => count + (Number(scores[key] ?? 0) !== 0 ? 1 : 0), 0),
    });
    return [
      makeScope("main", translate("Đếm chính"), mainKeys),
      makeScope("limited", translate("Nhân vật giới hạn đang hiển thị và trang bị"), limitedKeys),
      makeScope("standard", translate("Nhân vật thường"), standardKeys),
      makeScope("all", translate("Tỷ số gacha"), allKeys),
    ];
  }, [gameId, getEquipmentKeys, limitedChars, scores, standardChars]);

  const requestResetScope = useCallback((scope) => {
    if (resetBusy || !scope?.keys?.length) return;
    setConfirmReset({ ...scope, gameId });
  }, [resetBusy, gameId]);

  const resetKeys = useCallback((keys, label = translate("{} bộ đếm", keys.length)) => {
    const unique = uniqueKeys(keys);
    if (resetBusy || !unique.length) return;
    setConfirmReset({
      id: "selection", gameId,
      label,
      keys: unique,
      affectedCount: unique.reduce((count, key) => count + (Number(scores[key] ?? 0) !== 0 ? 1 : 0), 0),
    });
  }, [resetBusy, scores, gameId]);

  const performReset = useCallback(async (scope) => {
    if (resetBusy || !scope?.keys?.length) return;

    setToasts(current => current.filter(toast => toast.scope !== toastScope));
    const remote = isAuthenticated;
    setConfirmReset(null);
    let previous, next;
    if (remote) {
      setPendingReset({ gameId, keys: scope.keys });
      try {
        const resetScope = scope.id === "all" ? "all" : scope.id === "main" ? "summary" : "selection";
        ({ previous, next } = await resetServerScores(resetScope, scope.keys));
      } catch (error) {
        notify(error.message || translate("Không thể đồng bộ thao tác đặt lại."), "error", { durationMs: 6000 });
        return;
      } finally {
        setPendingReset(null);
      }
    } else {
      const keys = new Set(scope.keys);
      const applied = setScores(current => {
        previous = current;
        next = {
          ...current,
          ...Object.fromEntries(scope.keys.map(key => [key, 0])),
          limitedHistory: current.limitedHistory.filter(key => !keys.has(key)),
          standardHistory: current.standardHistory.filter(key => !keys.has(key)),
        };
        return next;
      });
      if (!applied) {
        notify(translate("Không thể lưu thao tác đặt lại trên thiết bị."), "error");
        return;
      }
    }
    const changed = scope.keys.filter(key => Number(previous[key]) > 0);
    const resetAction = recordTimelineAction(previous, next, {
      type: "reset", label: translate("Đặt lại {}", scope.label),
      meta: { keys: scope.keys, affectedCount: changed.length },
    });
    notify(translate("Đã đặt lại {} bộ đếm.", changed.length), "warning", {
      durationMs: 8000,
      resetActionId: resetAction?.id,
      action: {
        label: translate("Hoàn tác"),
        onClick: () => {
          let before, restored;
          const applied = setScores(current => {
            before = current;
            restored = current;
            for (const key of changed) restored = applyScoreDelta(gameId, restored, key, previous[key]);
            return restored;
          });
          if (applied) recordTimelineAction(before, restored, { type: "restore", label: translate("Hoàn tác đặt lại {}", scope.label) });
        },
      },
    });
  }, [gameId, isAuthenticated, notify, recordTimelineAction, resetBusy, resetServerScores, setScores, toastScope]);

  const undoLastChange = useCallback(() => {
    undoTimelineAction();
    setToasts(current => current.filter(toast => toast.scope !== toastScope || !toast.action));
  }, [undoTimelineAction, toastScope]);

  const redoLastChange = useCallback(() => {
    redoTimelineAction();
    setToasts(current => current.filter(toast => toast.scope !== toastScope || !toast.action));
  }, [redoTimelineAction, toastScope]);

  const { wins, loses } = useMemo(() => {
    const manualWins = Number(scores.win ?? 0);
    const manualLoses = Number(scores.lose ?? 0);
    return {
      wins: manualWins,
      loses: manualLoses,
    };
  }, [scores]);

  useEffect(() => {
    const shortcuts = preferences.keyboardShortcuts;
    const onKeyDown = (event) => {
      if (event.repeat || event.isComposing || event.defaultPrevented || resetBusy || confirmReset?.gameId === gameId) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.closest("input, textarea, select, [role='dialog'], [role='textbox']") || target.isContentEditable)) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === shortcuts.win) updateScore("win", 1);
      if (key === shortcuts.lose) updateScore("lose", 1);
      if (key === shortcuts.undo) undoLastChange();
      if (key === shortcuts.redo) redoLastChange();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [preferences.keyboardShortcuts, redoLastChange, undoLastChange, updateScore, resetBusy, confirmReset, gameId]);

  const resetAllScope = resetScopes.find((scope) => scope.id === "all");
  const renderMainSection = () => (
    <MainCounterPanel
      key={`main-${storageScope.owner}-${gameId}`}
      customCounters={readCustomCounters(scores)}
      onCustomChange={changeCustomCounter}
      customDisabled={resetBusy || !sync.canEditValue}
      win={wins}
      lose={loses}
      x2={Number(scores.noDoi ?? 0)}
      x3={Number(scores.noBa ?? 0)}
      blas={gameId === "gi" ? Number(scores.blas ?? 0) : undefined}
      onScoreChange={updateScore}
      canEditValue={sync.canEditValue}
      onReset={() => setConfirmReset({ id: "choose", gameId })}
      resetStatus={resetBusy ? sync.pendingCount ? translate("Đang lưu {} thay đổi…", sync.pendingCount) : translate("Đang đặt lại…") : null}
      resetDisabled={resetBusy || !resetAllScope || resetAllScope.affectedCount === 0}
      onUndo={undoLastChange}
      onRedo={redoLastChange}
      keyboardShortcuts={preferences.keyboardShortcuts}
      undoDisabled={undoCount === 0}
      redoDisabled={redoCount === 0}
      hiddenCounters={preferences.hiddenCounters}
      counterFeedbackSound={preferences.counterFeedbackSound}
    />
  );

  const renderLimitedSection = () => {
    return (
        <section key="limited" className="cc-home-module cc-home-module--limited">
        <div className="cc-home-module__header">
          <div className="cc-home-module__title-group">
            <span className="cc-home-module__icon cc-home-module__icon--limited" aria-hidden="true">★</span>
            <h2 className="cc-home-module__title">{translate("Nhân vật giới hạn")}</h2>
            <span className="cc-home-module__badge">{limitedCharacterViews.length} {translate("nhân vật ·")} {gameConfig.equipmentLabel}</span>
          </div>
          {canUseSettings ? (
            <Link to={`/admin/${gameId}/settings`} className="cc-home-module__action-link" title={translate("Quản lý nhân vật hiển thị")}>
              {translate("Chọn nhân vật")}
            </Link>
          ) : null}
          <button type="button" className="cc-home-panel-reset" disabled={resetScopes.find((scope) => scope.id === "limited")?.affectedCount === 0} onClick={() => requestResetScope(resetScopes.find((scope) => scope.id === "limited"))} aria-label={translate("Đặt lại nhóm nhân vật giới hạn")} title={translate("Đặt lại nhóm nhân vật giới hạn")}><RotateCcw size={16} aria-hidden="true"/><span>{translate("Đặt lại")}</span></button>
        </div>

        {availableCharacters.length === 0 ? (
          <StateMessage type="empty" title={translate("Chưa có dữ liệu cho {}", gameConfig.label)} description={translate("Chưa có danh mục nhân vật cho game này.")} />
        ) : selectedChars.length === 0 ? (
          <StateMessage type="empty" title={translate("Chưa chọn nhân vật")} description={canUseSettings ? translate("Mở Thiết lập hiển thị để chọn nhân vật cho Home và OBS.") : translate("Chưa có nhân vật được chọn để hiển thị.")} action={canUseSettings ? <Link to={`/admin/${gameId}/settings`} className="cc-button-accent inline-flex rounded-xl px-6 py-3 text-sm font-semibold">{translate("Thiết lập hiển thị")}</Link> : null} />
        ) : limitedCharacterViews.length === 0 ? (
          <StateMessage type="empty" title={translate("Chưa có nhân vật giới hạn")} description={canUseSettings ? translate("Chọn thêm nhân vật giới hạn trong Cài đặt.") : translate("Chưa có nhân vật giới hạn được chọn để hiển thị.")} compact />
        ) : (
          <div className="cc-home-character-grid cc-home-character-grid--limited">
            {limitedCharacterViews.map(({ character, equipment }) => (
              <MemoLimitedCharacterCard
                key={characterKey(character)}
                character={character}
                equipment={equipment}
                equipmentLabel={gameConfig.equipmentLabel}
                characterValue={Number(scores[characterKey(character)] ?? 0)}
                equipmentValue={equipment ? Number(scores[equipmentKey(equipment.id)] ?? 0) : 0}
                onScoreChange={updateScore}
                canEditValue={sync.canEditValue}
                onRequestReset={resetKeys}
                counterFeedbackSound={preferences.counterFeedbackSound}
              />
            ))}
          </div>
        )}
      </section>
    );
  };

  const renderStandardSection = () => {
    const count = standardChars.length;
    const targetRows = Math.max(1, Math.floor(Math.sqrt(count)));
    const targetColumns = Math.max(1, Math.ceil(count / targetRows));
    return (
      <section key="standard" className={`cc-home-module cc-home-module--standard${standardCollapsed ? " is-standard-collapsed" : ""}`}>
        <div className="cc-home-module__header">
          <div className="cc-home-module__title-group">
            <span className="cc-home-module__icon cc-home-module__icon--standard" aria-hidden="true">✦</span>
            <h2 className="cc-home-module__title">{translate("Nhân vật thường")}</h2>
            <span className="cc-home-module__badge">{standardChars.length} {translate("nhân vật")}</span>
          </div>
          {!standardCollapsed && <button type="button" className="cc-home-panel-reset" disabled={resetScopes.find((scope) => scope.id === "standard")?.affectedCount === 0} onClick={() => requestResetScope(resetScopes.find((scope) => scope.id === "standard"))} aria-label={translate("Đặt lại nhóm nhân vật thường")} title={translate("Đặt lại nhóm nhân vật thường")}><RotateCcw size={16} aria-hidden="true"/><span>{translate("Đặt lại")}</span></button>}
          <button
            type="button"
            className={`cc-standard-collapse-toggle${showStandardCollapseHint ? " is-discovery" : ""}`}
            onClick={toggleStandardSection}
            aria-expanded={!standardCollapsed}
            aria-controls="cc-standard-content"
            aria-describedby={showStandardCollapseHint ? "cc-standard-collapse-hint" : undefined}
            aria-label={translate(standardCollapsed ? "Mở rộng nhóm nhân vật thường" : "Thu gọn nhóm nhân vật thường")}
            title={translate(standardCollapsed ? "Mở rộng nhóm nhân vật thường" : "Thu gọn nhóm nhân vật thường")}
          >
            <svg className="cc-standard-collapse-chevron" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 7l5 5-5 5M12 7l5 5-5 5M21 5v14" />
            </svg>
          </button>
        </div>
        <div id="cc-standard-content" className="cc-standard-content" hidden={standardCollapsed}>
          {showStandardCollapseHint && <p id="cc-standard-collapse-hint" className="cc-standard-collapse-hint">
            <span aria-hidden="true">✦</span>
            <span>{translate("Dùng OBS chỉ có thống kê và Limited? Nhấn nút thu gọn để mở rộng vùng đếm chính.")}</span>
          </p>}

          {standardChars.length === 0 ? (
            <StateMessage type="empty" title={translate("Không có nhân vật phù hợp")} description={canUseSettings ? translate("Chọn thêm nhân vật thường trong Cài đặt.") : translate("Chưa có nhân vật được chọn để hiển thị.")} compact />
          ) : (
            <div className="cc-home-character-grid cc-home-character-grid--standard" style={{ "--cc-standard-columns": targetColumns }}>
              {standardChars.map((character) => (
                <MemoStandardCharacterCard
                  key={characterKey(character)}
                  character={character}
                  value={Number(scores[characterKey(character)] ?? 0)}
                  onScoreChange={updateScore}
                  canEditValue={sync.canEditValue}
                  onRequestReset={resetKeys}
                  counterFeedbackSound={preferences.counterFeedbackSound}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    );
  };

  return (
    <>
      {user?.username && <ObsChoice key={user.username} gameId={gameId} gameLabel={gameConfig.label}
        username={user.username} limited={limitedChars} standard={standardChars}
        onCopied={() => notify(translate("Đã sao chép URL overlay."))} />}
      <PageLayout
        isHome
      title="Character Counter"
      subtitle={translate("Bảng điều khiển livestream")}
        actions={(
          <>
            <GameSwitcher dropdown />
            <details className="cc-home-secondary-actions group relative">
              <summary className="cc-button-minimal cursor-pointer list-none whitespace-nowrap px-3 py-1.5 text-xs font-semibold"><Grid2X2 aria-hidden="true" />{translate("Công cụ")} <span aria-hidden="true">⌄</span></summary>
              <div className="cc-panel cc-home-admin-menu absolute right-0 top-full mt-1 z-50 grid min-w-44 gap-1 p-2 shadow-[var(--cc-shadow-lg)]">
                {canUseSettings ? <Link to={`/admin/${gameId}/settings`} className="cc-home-admin-menu__link px-3 py-2 text-xs font-semibold">{translate("Thiết lập")}</Link> : null}
                {canViewAnalytics ? <Link to="/admin/analytics" className="cc-home-admin-menu__link px-3 py-2 text-xs font-semibold">{translate("Thống kê")}</Link> : null}
                <Link to={buildObsPath(gameId, { owner: user?.username })} className="cc-home-admin-menu__link px-3 py-2 text-xs font-semibold">Overlay OBS</Link>
                <Link to={buildObsPath(gameId, { owner: user?.username }, { layout: "compact" })} className="cc-home-admin-menu__link px-3 py-2 text-xs font-semibold">{translate("OBS gọn · Trong suốt")}</Link>
                <Link to={buildObsPath(gameId, { owner: user?.username }, { layout: "compact-limited" })} className="cc-home-admin-menu__link px-3 py-2 text-xs font-semibold">{translate("OBS gọn · Chỉ Limited")}</Link>
                <Link to={buildObsPath(gameId, { owner: user?.username }, { layout: "compact-columns" })} className="cc-home-admin-menu__link px-3 py-2 text-xs font-semibold">{translate("OBS gọn · 2 cột")}</Link>
              </div>
            </details>
          </>
        )}
      >
        {sync.failed ? <StateMessage type="error" title={translate("Chưa đồng bộ với OBS")} description={sync.storageFailure ? translate("Không thể lưu thay đổi trên thiết bị; số mới chưa được áp dụng. Hãy kiểm tra dung lượng hoặc quyền lưu trữ của trình duyệt.") : !sync.pendingCount ? translate("Chưa xác nhận được kết quả. Hãy tải lại số từ máy chủ và kiểm tra trước khi đếm tiếp.") : translate("Còn {} thay đổi chưa được lưu trên máy chủ. OBS vẫn có thể hiển thị số cũ.", sync.pendingCount)} action={<button type="button" className="cc-button-accent rounded-full px-5 py-2 text-sm font-bold" onClick={sync.retry}>{translate("Thử đồng bộ lại")}</button>} /> : null}
        {catalogLoading && !hasCachedCatalog ? (
            <div className="cc-home-loading" role="status" aria-live="polite"><span className="cc-home-loading__line" /><div>{[0,1,2,3].map((item) => <span key={item} />)}</div></div>
        ) : null}
        {catalogError ? <StateMessage type="error" title={hasCachedCatalog ? translate("Chưa cập nhật được danh mục nhân vật") : translate("Không tải được danh mục nhân vật")} description={hasCachedCatalog ? translate("Đang hiển thị danh mục đã tải gần nhất.") : translate("Dữ liệu danh mục đang tạm thời không sẵn sàng. Hãy thử tải lại.")} action={<button type="button" className="cc-button-accent rounded-full px-5 py-2 text-sm font-bold" onClick={() => refetchCatalog().catch(() => {})}>{translate("Thử lại")}</button>} /> : null}
        {hasCachedCatalog || (!catalogLoading && !catalogError) ? (
          <>
            <div className={`cc-home-dashboard-grid${standardCollapsed ? " is-standard-collapsed" : ""}`} inert={resetBusy} aria-busy={resetBusy}>
              {renderMainSection()}
              {renderLimitedSection()}
              {renderStandardSection()}
            </div>
          </>
        ) : null}
      </PageLayout>

      {confirmReset?.gameId === gameId && <ResetDialog
        scopes={resetScopes}
        initialScope={confirmReset}
        onCancel={() => setConfirmReset(null)}
        onConfirm={performReset}
      />}
      <Toast
        toasts={toasts.filter(toast => toast.scope !== toastScope || !toast.resetActionId || past.some(action => action.id === toast.resetActionId))}
        activeScope={toastScope}
        onDismiss={dismissToast}
      />
    </>
  );
}
