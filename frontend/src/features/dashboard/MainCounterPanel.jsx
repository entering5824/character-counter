import { MAX_CUSTOM_COUNTERS, MAX_CUSTOM_LABEL_LENGTH, customKey, normalizeCustomLabel, validCustomLabel } from "../../../../shared/counters/customCounters.js";
import { translate } from "../../shared/i18n/language.js";
import { memo, useMemo, useState } from "react";
import ScoreStepper from "@/shared/components/ScoreStepper.jsx";
import { BarChart3, Check, Sparkles, Star, Trophy, X } from "lucide-react";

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
  blas,
  customCounters = [],
  onCustomChange = /** @type {((kind: string, id: string, label?: string) => boolean) | undefined} */ (undefined),
  customDisabled = false,
  onScoreChange,
  canEditValue,
  onReset,
  resetStatus,
  resetDisabled = false,
  onUndo,
  onRedo,
  keyboardShortcuts = /** @type {Record<string, string>} */ ({}),
  shortcutsEnabled = true,
  onShortcutsChange = undefined,
  undoDisabled = false,
  redoDisabled = false,
  hiddenCounters = [],
  counterFeedbackSound = false,
}) {
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState(null);
  const label = normalizeCustomLabel(draft);
  const labelValid = (!editing || customCounters.some(row=>row.id===editing)) && validCustomLabel(label) && !customCounters.some(row=>row.id!==editing && row.label===label);
  const submitCustom = event => {
    event.preventDefault();
    if (!labelValid || customDisabled || !onCustomChange || (!editing && customCounters.length>=MAX_CUSTOM_COUNTERS)) return;
    const id = editing || (globalThis.crypto?.randomUUID?.() ?? `c_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,12)}`);
    if (onCustomChange(editing ? "rename" : "create", id, label)) { setDraft(""); setEditing(null); }
  };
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
      { key: "win", label: translate("Thắng"), shortcut: shortcuts.win.toUpperCase(), value: win, priority: "primary" },
      { key: "lose", label: translate("Thua"), shortcut: shortcuts.lose.toUpperCase(), value: lose, priority: "primary" },
      { key: "noDoi", label: "X2", value: x2, priority: "secondary", description: translate("Số lần ghi nhận kết quả hệ số 2") },
      ...(blas === undefined ? [] : [{ key: "blas", label: "BLAS", value: blas, priority: "secondary", description: translate("Bắt Lấy Ánh Sáng") }]),
    ].filter((item) => !hidden.has(item.key));
  }, [blas, hiddenCounters, lose, shortcuts.lose, shortcuts.win, win, x2]);

  const primaryTiles = scoreTiles.filter((item) => item.priority === "primary");
  const secondaryTiles = scoreTiles.filter((item) => item.priority === "secondary");

  return (
    <section id="main-counter" tabIndex={-1} className="cc-home-counter" aria-label={translate("Đếm chính")}>
      <div className="cc-main-control-panel">
        <div className="cc-main-summary-bar">
          <div className="cc-main-summary-heading">
            <span className="cc-main-summary-label"><Trophy aria-hidden="true" />{translate("Tổng kết quả")}</span>
            <div className="cc-main-summary-tools" role="group" aria-label={translate("Lịch sử thay đổi")}>
              <button type="button" className="cc-main-icon-action" disabled={undoDisabled} onClick={onUndo} aria-label={shortcutsEnabled ? translate("Hoàn tác (Phím {})", shortcuts.undo.toUpperCase()) : translate("Hoàn tác")} title={translate("Hoàn tác")}><UndoIcon />{shortcutsEnabled && <span className="cc-main-key-hint">{shortcuts.undo.toUpperCase()}</span>}</button>
              <button type="button" className="cc-main-icon-action" disabled={redoDisabled} onClick={onRedo} aria-label={shortcutsEnabled ? translate("Làm lại (Phím {})", shortcuts.redo.toUpperCase()) : translate("Làm lại")} title={translate("Làm lại")}><RedoIcon />{shortcutsEnabled && <span className="cc-main-key-hint">{shortcuts.redo.toUpperCase()}</span>}</button>
            </div>
          </div>

          <div className="cc-main-total cc-main-rate" title={winRate === null ? translate("Chưa có lượt thắng hoặc thua") : translate("Tỷ lệ thắng: {}/{}", win, judgedPulls)}>
            <span className="cc-main-summary-label"><BarChart3 aria-hidden="true" />{translate("Tỷ lệ thắng")}</span>
            {winRate === null ? <div className="cc-main-rate__empty-state"><strong className="cc-main-rate__empty">—</strong><span className="cc-main-rate__hint">{translate("Chưa có kết quả")}</span></div> : <strong>{winRate}%</strong>}
          </div>
        </div>

        <div className="cc-main-counter-stack">
          {[...primaryTiles, ...secondaryTiles].map((item) => (
            <div
              key={item.key}
              title={item.description}
              className={`cc-main-counter-card cc-main-counter-card--${item.key} cc-main-counter-card--${item.priority}`}
            >
              <div className="cc-main-counter-card__meta">
                <span className="cc-main-counter-card__label"><CounterIcon kind={item.key} />{item.label}</span>
                {shortcutsEnabled && item.shortcut ? (
                  <span className="cc-main-counter-card__shortcut" title={translate("Phím tắt: {}", item.shortcut)}>
                    {item.shortcut}
                  </span>
                ) : null}
              </div>
              <ScoreStepper
                size="compact"
                value={item.value}
                onChange={(delta) => onScoreChange(item.key, delta)}
                ariaLabel={item.label}
                canEditValue={canEditValue}
                feedbackSound={counterFeedbackSound}
              />
            </div>
          ))}
          {customCounters.map(row => (
            <div key={row.id} className="cc-main-counter-card cc-main-counter-card--custom cc-main-counter-card--secondary">
              <div className="cc-main-counter-card__meta cc-custom-counter-meta">
                <span className="cc-main-counter-card__label" title={row.label}>{row.label}</span>
                <span className="cc-custom-counter-tools">
                  <button type="button" disabled={customDisabled} aria-label={`${translate("Đổi tên")} ${row.label}`} title={translate("Đổi tên")} onClick={()=>{setEditing(row.id);setDraft(row.label);}}>✎</button>
                  <button type="button" disabled={customDisabled} aria-label={`${translate("Xóa")} ${row.label}`} title={translate("Xóa")} onClick={()=>{if(row.value>0 && !window.confirm(translate("Xóa bộ đếm {}?",row.label))) return; if(onCustomChange?.("delete",row.id,undefined)&&editing===row.id){setEditing(null);setDraft("");}}}><X size={12}/></button>
                </span>
              </div>
              <ScoreStepper size="compact" value={row.value} onChange={customDisabled?undefined:delta=>onScoreChange(customKey(row),delta)} ariaLabel={row.label} canEditValue={canEditValue&&!customDisabled} feedbackSound={counterFeedbackSound}/>
            </div>
          ))}
        </div>
        <p className="cc-counter-help">{translate("X2 đếm số lần nổ đôi. Đặt tên để thêm bộ đếm riêng, ví dụ X3 cho nổ ba.")}</p>
        {onCustomChange && (editing || customCounters.length < MAX_CUSTOM_COUNTERS) && <form className="cc-custom-counter-form" onSubmit={submitCustom}>
          <input aria-label={translate("Tên bộ đếm tùy chỉnh")} placeholder={editing ? translate("Đổi tên") : translate("Tên bộ đếm (VD: BONUS, EARLY)")} value={draft} maxLength={MAX_CUSTOM_LABEL_LENGTH} disabled={customDisabled} onChange={event=>setDraft(event.target.value)} autoComplete="off" />
          <button type="submit" disabled={!labelValid||customDisabled} title={editing?translate("Lưu"):translate("Thêm bộ đếm")} aria-label={editing?translate("Lưu"):translate("Thêm bộ đếm")}>{editing?<Check size={16}/>:"+"}</button>
          {editing&&<button type="button" onClick={()=>{setEditing(null);setDraft("");}} aria-label={translate("Hủy")}><X size={16}/></button>}
          {!editing && (!draft.trim() || labelValid) && <small className="cc-custom-counter-hint">{translate("Nhấn + hoặc Enter để thêm bộ đếm.")}</small>}
          {draft.trim()&&!labelValid&&<small role="status">{translate("Tên trùng hoặc không hợp lệ (A–Z, 0–9, tối đa 10 ký tự).")}</small>}
        </form>}

        {onShortcutsChange && <label className="cc-shortcut-option">
          <input type="checkbox" checked={shortcutsEnabled} onChange={event => onShortcutsChange(event.target.checked)} />
          {translate("Phím tắt cho trò chơi này")}
        </label>}
        {onShortcutsChange && shortcutsEnabled && <small className="cc-shortcut-guide">
          {[[translate("Thắng"), shortcuts.win], [translate("Thua"), shortcuts.lose],
            [translate("Hoàn tác"), shortcuts.undo], [translate("Làm lại"), shortcuts.redo]]
            .map(([label, key]) => <span key={label}><kbd>{key.toUpperCase()}</kbd> {label}</span>)}
        </small>}
        <div className="cc-main-action-row">
          <button type="button" className="cc-main-reset-trigger" disabled={resetDisabled}
            aria-haspopup="dialog" onClick={onReset}>
            <ResetIcon />
            <span aria-live="polite">{resetStatus || translate("Đặt lại bộ đếm")}</span>
          </button>
        </div>
      </div>
    </section>
  );
}

function CounterIcon({ kind }) {
  if (kind === "win" || kind === "lose") {
    const StatusIcon = kind === "win" ? Check : X;
    return <span className={`cc-main-counter-card__icon cc-main-counter-card__icon-badge cc-main-counter-card__icon-badge--${kind}`} aria-hidden="true"><StatusIcon /></span>;
  }
  const Icon = kind === "noDoi" ? Sparkles : Star;
  return <Icon className="cc-main-counter-card__icon" aria-hidden="true" />;
}

export default memo(MainCounterPanel);
