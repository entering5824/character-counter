import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import StateMessage from "@/shared/components/StateMessage.jsx";
import { fetchPublicStats } from "@/shared/api/publicApi.js";
import { getGameAccentStyle, getGameUiMeta } from "@/shared/lib/games/ui.js";
import { GAME_IDS, getGameConfig } from "@/shared/lib/games/registry.js";

const numberFormatter = new Intl.NumberFormat("vi-VN");

function formatNumber(value) {
  return numberFormatter.format(Number(value ?? 0));
}

function formatSince(value) {
  if (!value) return "Đang cập nhật";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Đang cập nhật";
  return new Intl.DateTimeFormat("vi-VN", { month: "long", year: "numeric" }).format(date);
}

function GamePullTile({ game, value }) {
  const meta = getGameUiMeta(game);
  const config = getGameConfig(game);
  return (
    <div className="cc-showcase-game-tile px-3 py-3" style={getGameAccentStyle(game)}>
      <div className="flex items-center gap-2">
        <span className="cc-showcase-game-mark" aria-hidden="true">{meta.mark}</span>
        <div className="min-w-0">
          <div className="cc-showcase-game-short">{meta.short}</div>
          <div className="cc-showcase-game-label">{config.label}</div>
        </div>
      </div>
      <div className="cc-stat-number mt-3 text-lg font-black text-white">{formatNumber(value)}</div>
    </div>
  );
}

function StatIcon({ children }) {
  return (
    <span className="cc-showcase-stat-icon" aria-hidden="true">
      {children}
    </span>
  );
}

function StatCard({ icon, value, label, children, featured = false }) {
  return (
    <article className={`${featured ? "cc-panel-strong" : "cc-panel"} cc-showcase-stat relative overflow-hidden p-6`}>
      <div className="flex items-center gap-5">
        <StatIcon>{icon}</StatIcon>
        <div>
          <div className="cc-stat-number text-5xl font-black text-white max-sm:text-4xl">{value}</div>
          <div className="mt-1 text-sm font-semibold text-[var(--cc-text-secondary)]">{label}</div>
        </div>
      </div>
      {children}
    </article>
  );
}

export default function ShowcaseScreen() {
  const [stats, setStats] = useState(null);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    let active = true;
    fetchPublicStats()
      .then((data) => {
        if (!active) return;
        setStats(data);
        setStatus(data ? "ready" : "empty");
      })
      .catch(() => {
        if (active) setStatus("error");
      });
    return () => {
      active = false;
    };
  }, []);

  const totalPulls = useMemo(() => Object.values(stats?.totalPullsTracked ?? {})
    .reduce((total, value) => total + Number(value), 0), [stats]);

  return (
    <div className="cc-showcase app-canvas relative min-h-screen overflow-hidden text-white">
      <header className="relative border-b border-[var(--cc-border-soft)] bg-[var(--cc-bg-base)]">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-8 max-sm:px-5">
          <Link to="/showcase" className="flex items-center gap-2.5 text-sm font-black tracking-tight text-white">
            <span className="grid h-8 w-8 place-items-center rounded-full cc-brand-mark text-xs">C</span>
            Bộ đếm nhân vật
          </Link>
          <Link to="/" className="cc-button-minimal rounded-full px-3 py-1.5 text-xs font-semibold text-zinc-300 transition hover:text-white">← Về ứng dụng</Link>
        </div>
      </header>

      <main className="relative mx-auto flex w-full max-w-7xl flex-col px-8 pb-12 pt-8 max-sm:px-5 max-sm:pb-8 max-sm:pt-6">
        <section className="cc-panel-strong relative mb-6 overflow-hidden px-8 py-8 text-left max-sm:px-5 max-sm:py-7">
          <div className="cc-subtle-grid pointer-events-none absolute inset-0" aria-hidden="true" />
          <div className="relative max-w-4xl">
            <div className="cc-eyebrow mb-4">Số liệu công khai</div>
            <h1 className="cc-display-title max-w-3xl text-white">
              Những con số nói thay trải nghiệm
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-[var(--cc-text-secondary)]">
              Theo dõi các chỉ số công khai của bộ đếm nhân vật trong một workspace gọn, rõ và dễ kiểm chứng.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Link to="/login" className="cc-button-accent inline-flex">Đăng nhập</Link>
            </div>
          </div>
        </section>

        {status === "error" ? (
          <StateMessage type="error" title="Số liệu tạm thời không khả dụng" description="Dịch vụ dữ liệu chưa phản hồi. Bạn vẫn có thể đăng nhập." className="mb-6 w-full" compact />
        ) : null}

        {status === "loading" ? (
          <StateMessage type="loading" title="Đang tải số liệu" description="Đang tổng hợp thống kê công khai." className="mb-6 w-full" compact />
        ) : null}

        {status === "empty" ? (
          <StateMessage type="empty" title="Chưa có số liệu công khai" description="Các chỉ số sẽ xuất hiện khi hệ thống có đủ dữ liệu." className="mb-6 w-full" compact />
        ) : null}

        {status === "ready" && stats ? (
          <div className="grid grid-cols-2 gap-5 max-md:grid-cols-1">
            <StatCard
              value={formatNumber(stats.totalUniqueStreamers)}
              label="streamer tin dùng"
              icon={<svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>}
            />

            <StatCard
              featured
              value={`${formatNumber(totalPulls)}+`}
              label="lượt pull đã ghi nhận"
              icon={<svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="m13 2-2 8h7l-9 12 2-9H4z"/></svg>}
            >
              <div className="mt-6 grid grid-cols-4 gap-2 border-t border-white/[0.06] pt-5 max-sm:grid-cols-2">
                {GAME_IDS.map((game) => (
                  <GamePullTile key={game} game={game} value={stats.totalPullsTracked[game]} />
                ))}
              </div>
            </StatCard>

            <StatCard
              value={formatNumber(stats.activeLast7Days)}
              label="streamer hoạt động tuần này"
              icon={<svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M13 2 3 14h9l-1 8 10-12h-9z"/></svg>}
            />

            <StatCard
              value={formatSince(stats.since)}
              label="Hoạt động từ"
              icon={<svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>}
            />
          </div>
        ) : null}

        <p className="mt-8 text-center text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-600">
          Dữ liệu tổng hợp ẩn danh · Không hiển thị thông tin cá nhân
        </p>
      </main>
    </div>
  );
}
