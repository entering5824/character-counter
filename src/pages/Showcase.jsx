import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import EmptyState from "../components/EmptyState.jsx";
import { fetchPublicStats } from "../lib/stateApi.js";
import { getGameAccentStyle, getGameUiMeta } from "../lib/gameUi.js";
import { getGameConfig } from "../lib/games/registry.js";

const GAME_ORDER = ["zzz", "gi", "hsr", "ww"];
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
        <span className="grid h-7 w-7 place-items-center rounded-full border border-white/10 bg-white/[0.045] text-[11px] font-black text-white" aria-hidden="true">{meta.mark}</span>
        <div className="min-w-0">
          <div className="text-[10px] font-black uppercase tracking-[0.12em] text-white/55">{meta.short}</div>
          <div className="truncate text-[10px] font-bold text-white/35">{config.label}</div>
        </div>
      </div>
      <div className="cc-stat-number mt-3 text-lg font-black text-white">{formatNumber(value)}</div>
    </div>
  );
}

function StatIcon({ children }) {
  return (
    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-white/[0.08] bg-white/[0.035] text-zinc-200 shadow-[inset_0_1px_0_rgba(255,255,255,.06)]" aria-hidden="true">
      {children}
    </span>
  );
}

function StatCard({ icon, value, label, children, featured = false }) {
  return (
    <article className={`${featured ? "cc-panel-strong" : "cc-panel"} relative overflow-hidden rounded-[26px] p-6`}>
      <div className="flex items-center gap-5">
        <StatIcon>{icon}</StatIcon>
        <div>
          <div className="cc-stat-number text-5xl font-black text-white max-sm:text-4xl">{value}</div>
          <div className="mt-1 text-sm font-semibold text-zinc-400">{label}</div>
        </div>
      </div>
      {children}
    </article>
  );
}

export default function Showcase() {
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
    <div className="app-canvas relative min-h-screen overflow-hidden text-white">
      <header className="relative border-b border-white/[0.06] bg-[#08090d]/[0.82] backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-8 max-sm:px-5">
          <Link to="/showcase" className="flex items-center gap-2.5 text-sm font-black tracking-tight text-white">
            <span className="grid h-8 w-8 place-items-center rounded-full cc-brand-mark text-xs">C</span>
            Bộ đếm nhân vật
          </Link>
          <Link to="/" className="cc-button-minimal rounded-full px-3 py-1.5 text-xs font-semibold text-zinc-300 transition hover:text-white">← Về ứng dụng</Link>
        </div>
      </header>

      <main className="relative mx-auto flex min-h-[calc(100vh-64px)] w-full max-w-7xl flex-col justify-center px-8 py-16 max-sm:px-5 max-sm:py-10">
        <section className="cc-panel-strong relative mb-8 overflow-hidden rounded-[32px] px-8 py-10 text-center max-sm:px-5">
          <div className="cc-subtle-grid pointer-events-none absolute inset-0" aria-hidden="true" />
          <div className="relative mx-auto max-w-4xl">
            <div className="cc-pill mx-auto mb-5 w-fit">Số liệu công khai</div>
            <h1 className="text-[clamp(34px,6vw,76px)] font-black leading-[0.9] tracking-[-0.075em] text-white">
              Những con số nói thay trải nghiệm
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-sm leading-6 text-zinc-400">
              Một showcase tối giản cho số liệu sử dụng, giữ độ tin cậy bằng typography lớn, khoảng trắng rõ và điểm nhấn gradient có kiểm soát.
            </p>
          </div>
        </section>

        {status === "error" ? (
          <EmptyState type="error" title="Không thể tải số liệu" description="Không thể tải số liệu tổng hợp lúc này." className="mx-auto mb-6 w-full max-w-2xl" compact />
        ) : null}

        {status === "loading" ? (
          <EmptyState type="loading" title="Đang tải số liệu" description="Đang tổng hợp thống kê công khai." className="mx-auto mb-6 w-full max-w-2xl" compact />
        ) : null}

        {status === "empty" ? (
          <EmptyState type="empty" title="Chưa có số liệu" description="Showcase sẽ hiển thị khi hệ thống có đủ dữ liệu công khai." className="mx-auto mb-6 w-full max-w-2xl" compact />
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
                {GAME_ORDER.map((game) => (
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
