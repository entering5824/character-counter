import { useSyncStatus } from "../lib/syncStatus.js";

const LABELS = {
  idle: "Sẵn sàng",
  loading: "Đang đồng bộ",
  saving: "Đang lưu",
  saved: "Đã lưu",
  loaded: "Đã đồng bộ",
  offline: "Mất kết nối · lưu tạm",
  error: "Lưu thất bại",
};

const DOT_CLASS = {
  idle: "bg-slate-400",
  loading: "bg-cyan-300 animate-pulse",
  saving: "bg-cyan-300 animate-pulse",
  saved: "bg-emerald-300",
  loaded: "bg-cyan-300",
  offline: "bg-amber-300",
  error: "bg-rose-300",
};

const BADGE_CLASS = {
  idle: "border-zinc-700 bg-zinc-900/75 text-zinc-300",
  loading: "border-cyan-400/30 bg-cyan-500/10 text-cyan-100",
  saving: "border-cyan-400/30 bg-cyan-500/10 text-cyan-100",
  saved: "border-emerald-400/30 bg-emerald-500/10 text-emerald-100",
  loaded: "border-cyan-400/30 bg-cyan-500/10 text-cyan-100",
  offline: "border-amber-400/35 bg-amber-500/10 text-amber-100",
  error: "border-rose-400/35 bg-rose-500/10 text-rose-100",
};

function formatClock(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function getDetail(status) {
  if (status.phase === "saving" && status.pendingWrites > 1) return `${status.pendingWrites} tác vụ`;
  if (status.phase === "loading" && status.activeReads > 1) return `${status.activeReads} tác vụ`;
  if (status.phase === "saved") return formatClock(status.lastSavedAt);
  if (status.phase === "loaded") return formatClock(status.lastLoadedAt);
  if (status.phase === "offline" || status.phase === "error") return status.lastError?.status ? `HTTP ${status.lastError.status}` : "local only";
  return "";
}

export default function SyncStatusBadge({ compact = false }) {
  const status = useSyncStatus();
  const label = LABELS[status.phase] ?? LABELS.idle;
  const detail = getDetail(status);
  const title = status.lastError?.message
    ? `${label}: ${status.lastError.message}`
    : label;

  return (
    <div
      className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.11em] ${BADGE_CLASS[status.phase] ?? BADGE_CLASS.idle}`}
      title={title}
      role="status"
      aria-live="polite"
    >
      <span className={`h-2 w-2 rounded-full ${DOT_CLASS[status.phase] ?? DOT_CLASS.idle}`} aria-hidden="true" />
      <span>{label}</span>
      {!compact && detail ? <span className="font-mono text-xs text-current">{detail}</span> : null}
    </div>
  );
}
