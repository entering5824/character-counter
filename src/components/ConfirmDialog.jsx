import { useEffect, useId, useRef } from "react";

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function ConfirmDialog({ open, title, body, confirmLabel = "Xác nhận", cancelLabel = "Hủy", tone = "danger", onConfirm, onCancel }) {
  const titleId = useId();
  const panelRef = useRef(null);
  const cancelRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const previousFocus = document.activeElement;
    cancelRef.current?.focus();
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCancel?.();
        return;
      }
      if (event.key !== "Tab") return;
      const items = [...(panelRef.current?.querySelectorAll(FOCUSABLE) ?? [])];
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
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previousFocus?.focus?.();
    };
  }, [open, onCancel]);

  if (!open) return null;
  const toneClass = tone === "danger"
    ? "border-[color:var(--cc-danger)]/40 bg-rose-500/12 text-rose-100 hover:bg-rose-500/18"
    : "border-violet-400/40 bg-violet-500/15 text-violet-100 hover:bg-violet-500/22";
  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-black/70 px-4 backdrop-blur-sm" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel?.(); }}>
      <div ref={panelRef} className="w-full max-w-md rounded-2xl border border-slate-700/70 bg-[var(--cc-bg-elevated)] p-6 shadow-[var(--cc-shadow-lg)]" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div id={titleId} className="text-lg font-bold tracking-[-.02em] text-white">{title}</div>
        <div className="mt-2 text-sm leading-6 text-slate-300">{body}</div>
        <div className="mt-5 flex justify-end gap-2">
          <button ref={cancelRef} type="button" className="rounded-xl border border-slate-700 bg-black/25 px-4 py-2 text-sm font-semibold text-slate-300 hover:bg-white/5" onClick={onCancel}>{cancelLabel}</button>
          <button type="button" className={`rounded-xl border px-4 py-2 text-sm font-semibold ${toneClass}`} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}
