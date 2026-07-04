import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { fetchPublicStats } from "../lib/stateApi.js";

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

function StatIcon({ children, tone }) {
  return (
    <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl border ${tone}`} aria-hidden="true">
      {children}
    </span>
  );
}

export default function Showcase() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetchPublicStats()
      .then((data) => {
        if (active) setStats(data);
      })
      .catch(() => {
        if (active) setError("Không thể tải số liệu tổng hợp lúc này.");
      });
    return () => {
      active = false;
    };
  }, []);

  const totalPulls = useMemo(() => Object.values(stats?.totalPullsTracked ?? {})
    .reduce((total, value) => total + Number(value), 0), [stats]);

  return (
    <div className="relative min-h-screen overflow-hidden bg-black text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_10%_45%,rgba(124,58,237,0.18),transparent_32%),radial-gradient(circle_at_88%_38%,rgba(14,165,233,0.16),transparent_34%)]" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.035] [background-image:linear-gradient(rgba(255,255,255,.5)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.5)_1px,transparent_1px)] [background-size:36px_36px]" />

      <header className="relative border-b border-white/10">
        <div className="mx-auto flex h-20 w-full max-w-7xl items-center justify-between px-6">
          <Link to="/showcase" className="text-xl font-black tracking-[-0.03em] text-white">
            Character Counter
          </Link>
          <Link to="/" className="text-sm font-bold text-white/55 transition hover:text-sky-300">← Về ứng dụng</Link>
        </div>
      </header>

      <main className="relative mx-auto flex min-h-[calc(100vh-80px)] w-full max-w-7xl flex-col justify-center px-6 py-12">
        <h1 className="mx-auto mb-10 max-w-5xl bg-gradient-to-r from-violet-300 via-indigo-200 to-sky-300 bg-clip-text text-center text-5xl font-black tracking-[-0.045em] text-transparent max-md:text-4xl max-sm:text-3xl">
          Những con số nói thay trải nghiệm
        </h1>

        {error ? (
          <div className="mx-auto rounded-2xl border border-rose-500/30 bg-rose-500/10 px-6 py-4 text-sm font-bold text-rose-200">{error}</div>
        ) : null}

        {!stats && !error ? (
          <div className="mx-auto text-sm font-bold text-white/45">Đang tải số liệu tổng hợp…</div>
        ) : null}

        {stats ? (
          <div className="grid grid-cols-2 gap-5 max-md:grid-cols-1">
            <article className="relative overflow-hidden rounded-[26px] border border-violet-400/55 bg-gradient-to-br from-violet-500/[0.13] to-zinc-950/85 p-8 shadow-[0_22px_70px_rgba(76,29,149,0.22),inset_0_1px_0_rgba(255,255,255,0.09)]">
              <div className="flex items-center gap-6">
                <StatIcon tone="border-violet-400/30 bg-violet-500/10 text-violet-300">
                  <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                </StatIcon>
                <div><div className="font-mono text-7xl font-black tracking-[-0.06em] text-violet-300 max-sm:text-5xl">{formatNumber(stats.totalUniqueStreamers)}</div><div className="mt-1 text-xl font-bold text-white/75">streamer tin dùng</div></div>
              </div>
            </article>

            <article className="relative row-span-1 overflow-hidden rounded-[26px] border border-sky-400/55 bg-gradient-to-br from-sky-500/[0.13] to-zinc-950/85 p-8 shadow-[0_22px_70px_rgba(3,105,161,0.2),inset_0_1px_0_rgba(255,255,255,0.09)]">
              <div className="flex items-center gap-6">
                <StatIcon tone="border-sky-400/30 bg-sky-500/10 text-sky-300">
                  <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="m13 2-2 8h7l-9 12 2-9H4z"/></svg>
                </StatIcon>
                <div><div className="font-mono text-6xl font-black tracking-[-0.055em] text-sky-300 max-sm:text-5xl">{formatNumber(totalPulls)}+</div><div className="mt-1 text-xl font-bold text-white/75">lượt pull đã ghi nhận</div></div>
              </div>
              <div className="mt-7 grid grid-cols-4 gap-2 border-t border-white/10 pt-5 max-sm:grid-cols-2">
                {GAME_ORDER.map((game) => (
                  <div key={game} className="rounded-xl bg-black/25 px-3 py-2">
                    <div className="text-[10px] font-black uppercase tracking-[0.14em] text-white/35">{game}</div>
                    <div className="mt-1 font-mono text-lg font-black text-white/80">{formatNumber(stats.totalPullsTracked[game])}</div>
                  </div>
                ))}
              </div>
            </article>

            <article className="overflow-hidden rounded-[26px] border border-violet-400/45 bg-gradient-to-br from-violet-500/[0.1] to-zinc-950/85 p-8 shadow-[0_22px_70px_rgba(76,29,149,0.16),inset_0_1px_0_rgba(255,255,255,0.08)]">
              <div className="flex items-center gap-6">
                <StatIcon tone="border-violet-400/30 bg-violet-500/10 text-violet-300">
                  <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M13 2 3 14h9l-1 8 10-12h-9z"/></svg>
                </StatIcon>
                <div><div className="font-mono text-6xl font-black tracking-[-0.055em] text-violet-300 max-sm:text-5xl">{formatNumber(stats.activeLast7Days)}</div><div className="mt-1 text-xl font-bold text-white/75">streamer hoạt động tuần này</div></div>
              </div>
            </article>

            <article className="overflow-hidden rounded-[26px] border border-sky-400/45 bg-gradient-to-br from-sky-500/[0.1] to-zinc-950/85 p-8 shadow-[0_22px_70px_rgba(3,105,161,0.16),inset_0_1px_0_rgba(255,255,255,0.08)]">
              <div className="flex items-center gap-6">
                <StatIcon tone="border-sky-400/30 bg-sky-500/10 text-sky-300">
                  <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
                </StatIcon>
                <div><div className="text-4xl font-black tracking-[-0.04em] text-sky-300 max-sm:text-3xl">{formatSince(stats.since)}</div><div className="mt-2 text-xl font-bold text-white/75">Hoạt động từ</div></div>
              </div>
            </article>
          </div>
        ) : null}

        <p className="mt-7 text-center text-xs font-bold uppercase tracking-[0.14em] text-white/30">
          Dữ liệu tổng hợp ẩn danh · Không hiển thị thông tin cá nhân
        </p>
      </main>
    </div>
  );
}
