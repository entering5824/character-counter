import { useEffect } from "react";

export default function Toast({ toast, onDismiss }) {
  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(onDismiss, 2600);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;
  const tone = toast.tone === "error"
    ? "border-rose-400/40 text-rose-100"
    : "border-emerald-400/35 text-emerald-100";
  return (
    <div className={`fixed bottom-5 right-5 z-[90] max-w-sm rounded-xl border bg-[var(--cc-bg-elevated)] px-4 py-3 text-sm font-semibold shadow-[var(--cc-shadow-lg)] ${tone}`} role="status" aria-live="polite">
      {toast.message}
    </div>
  );
}
