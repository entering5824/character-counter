import { useEffect } from "react";

function ToastItem({ toast, onDismiss, hidden }) {
  useEffect(() => {
    const timer = window.setTimeout(() => onDismiss(toast.id), Math.max(1200, Number(toast.durationMs ?? 2600)));
    return () => window.clearTimeout(timer);
  }, [onDismiss, toast]);

  const tone = toast.tone === "error"
    ? "cc-toast--error"
    : toast.tone === "warning"
      ? "cc-toast--warning"
      : "cc-toast--success";

  return (
    <div hidden={hidden} style={hidden ? { display: "none" } : undefined} className={`cc-toast flex max-w-sm items-center gap-3 rounded-xl border bg-[var(--cc-bg-elevated)] px-4 py-3 text-sm font-semibold shadow-[var(--cc-shadow-lg)] ${tone}`} role="status" aria-live="polite">
      <span>{toast.message}</span>
      {toast.action ? (
        <button type="button" className="shrink-0 rounded-lg border border-current/25 px-2.5 py-1 text-xs font-black hover:bg-white/[0.06]" onClick={() => { toast.action.onClick?.(); onDismiss(toast.id); }}>
          {toast.action.label}
        </button>
      ) : null}
    </div>
  );
}

export default function Toast({ toasts = [], onDismiss, activeScope }) {
  if (!toasts.length) return null;
  return (
    <div className="cc-toast-stack fixed bottom-5 right-5 z-[90] grid gap-2">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} hidden={Boolean(activeScope && toast.scope && toast.scope !== activeScope)} />
      ))}
    </div>
  );
}
