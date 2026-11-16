import { memo, useMemo } from "react";
import ScoreStepper from "@/shared/components/ScoreStepper.jsx";

function UndoIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 7v6h6" />
      <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" />
    </svg>
  );
}

function RedoIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 7v6h-6" />
      <path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3L21 13" />
    </svg>
  );
}

function ResetIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
    </svg>
  );
}

function MainCounterPanel({
  win,
  lose,
  x2,
  x3,
  onScoreChange,
  onResetAll,
  resetScopes = [],
  onResetScope,
  resetDisabled = false,
  onUndo,
  onRedo,
  keyboardShortcuts = {},
  undoDisabled = false,
  redoDisabled = false,
  hiddenCounters = [],
  counterFeedbackSound = false,
}) {
  const totalPulls = win + lose + x2 + x3;
  const judgedPulls = win + lose;
  const winRate = judgedPulls > 0 ? Math.round((win / judgedPulls) * 100) : null;
  const shortcuts = {
    win: keyboardShortcuts.win || "w",
    lose: keyboardShortcuts.lose || "l",
    undo: keyboardShortcuts.undo || "z",
    redo: keyboardShortcuts.redo || "y",
  };

  const scoreTiles = useMemo(() => {
    const hidden = new Set(hiddenCounters);
    return [
      { key: "win", label: "Thắng", shortcut: shortcuts.win.toUpperCase(), value: win, priority: "primary" },
      { key: "lose", label: "Thua", shortcut: shortcuts.lose.toUpperCase(), value: lose, priority: "primary" },
      { key: "noDoi", label: "X2", value: x2, priority: "secondary" },
      { key: "noBa", label: "X3", value: x3, priority: "secondary" },
    ].filter((item) => !hidden.has(item.key));
  }, [hiddenCounters, lose, shortcuts.lose, shortcuts.win, win, x2, x3]);

  const primaryTiles = scoreTiles.filter((item) => item.priority === "primary");
  const secondaryTiles = scoreTiles.filter((item) => item.priority === "secondary");
  const mainReset = resetScopes.find((scope) => scope.id === "main");
  const limitedReset = resetScopes.find((scope) => scope.id === "limited");
  const standardReset = resetScopes.find((scope) => scope.id === "standard");

  return (
    <section className="cc-home-counter" aria-label="Đếm chính">
      <div className="cc-main-control-panel">
        <div className="cc-main-summary-bar">
          <div className="cc-main-total">
            <span>Tổng lượt</span>
            <strong>{totalPulls}</strong>
          </div>

          <div className="cc-main-total cc-main-rate" title={winRate === null ? "Chưa có lượt thắng hoặc thua" : `Tỷ lệ thắng: ${win}/${judgedPulls}`}>
            <span>Tỷ lệ thắng</span>
            <strong className={winRate === null ? "cc-main-rate__empty" : ""}>{winRate === null ? "Chưa có dữ liệu" : `${winRate}%`}</strong>
          </div>

          <div className="flex flex-col items-end gap-1.5">
            <div className="cc-main-summary-tools" aria-label="Lịch sử thay đổi">
              <button
                type="button"
                className="cc-main-icon-action"
                disabled={undoDisabled}
                onClick={onUndo}
                aria-label={`Hoàn tác (Phím ${shortcuts.undo.toUpperCase()})`}
                title={`Hoàn tác (${shortcuts.undo.toUpperCase()})`}
              >
                <UndoIcon />
                <span className="cc-main-key-hint">Z</span>
              </button>
              <button
                type="button"
                className="cc-main-icon-action"
                disabled={redoDisabled}
                onClick={onRedo}
                aria-label={`Làm lại (Phím ${shortcuts.redo.toUpperCase()})`}
                title={`Làm lại (${shortcuts.redo.toUpperCase()})`}
              >
                <RedoIcon />
                <span className="cc-main-key-hint">Y</span>
              </button>
            </div>

          </div>
        </div>

        <div className="cc-main-counter-stack">
          {[...primaryTiles, ...secondaryTiles].map((item) => (
            <div
              key={item.key}
              className={`cc-main-counter-card cc-main-counter-card--${item.key} cc-main-counter-card--${item.priority}`}
            >
              <div className="cc-main-counter-card__meta">
                <span className="cc-main-counter-card__label">{item.label}</span>
                {item.shortcut ? (
                  <span className="cc-main-counter-card__shortcut" title={`Phím tắt: ${item.shortcut}`}>
                    {item.shortcut}
                  </span>
                ) : null}
              </div>
              <ScoreStepper
                size="compact"
                value={item.value}
                onChange={(delta) => onScoreChange(item.key, delta)}
                ariaLabel={item.label}
                feedbackSound={counterFeedbackSound}
              />
            </div>
          ))}
        </div>

        <div className="cc-main-action-row">
          <details className="cc-main-reset-menu">
            <summary className="cc-main-reset-trigger">
              <ResetIcon />
              <span>Đặt lại</span>
              <span className="cc-main-reset-chevron" aria-hidden="true">⌄</span>
            </summary>
            <div className="cc-main-reset-actions" aria-label="Đặt lại bộ đếm">
              {mainReset ? (
                <button
                  type="button"
                  className="cc-setting-action"
                  disabled={mainReset.affectedCount === 0}
                  onClick={() => onResetScope?.(mainReset)}
                >
                  Đặt lại điểm chính
                </button>
              ) : null}
              {limitedReset ? (
                <button
                  type="button"
                  className="cc-setting-action"
                  disabled={limitedReset.affectedCount === 0}
                  onClick={() => onResetScope?.(limitedReset)}
                >
                  Đặt lại nhóm giới hạn
                </button>
              ) : null}
              {standardReset ? (
                <button
                  type="button"
                  className="cc-setting-action"
                  disabled={standardReset.affectedCount === 0}
                  onClick={() => onResetScope?.(standardReset)}
                >
                  Đặt lại nhóm thường
                </button>
              ) : null}
              {onResetAll ? (
                <button
                  type="button"
                  className="cc-setting-action cc-setting-action--destructive cc-main-reset-all"
                  disabled={resetDisabled}
                  onClick={onResetAll}
                  aria-label="Đặt lại toàn bộ tỷ số gacha"
                >
                  Đặt lại tất cả
                </button>
              ) : null}
            </div>
          </details>
        </div>
      </div>
    </section>
  );
}

export default memo(MainCounterPanel);
