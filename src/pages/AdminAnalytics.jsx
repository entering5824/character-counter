import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import Card from "../components/Card.jsx";
import PageLayout from "../components/PageLayout.jsx";
import SectionTitle from "../components/SectionTitle.jsx";
import { summaryToCsv } from "../lib/analyticsCsv.js";
import { fetchAdminAnalyticsSummary } from "../lib/stateApi.js";

const GAME_ORDER = ["zzz", "gi", "hsr", "ww"];
const TOOLTIP_STYLE = {
  background: "rgba(9, 9, 11, 0.96)",
  border: "1px solid rgb(63 63 70)",
  borderRadius: "12px",
  color: "white",
};

function downloadSummaryCsv(summary) {
  const blob = new Blob([`\uFEFF${summaryToCsv(summary)}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `analytics-summary-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function AdminAnalytics() {
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const loadSummary = useCallback(() => {
    setLoading(true);
    setError("");
    fetchAdminAnalyticsSummary()
      .then(setSummary)
      .catch(() => setError("Không thể tải dữ liệu analytics."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    let active = true;
    fetchAdminAnalyticsSummary()
      .then((data) => {
        if (active) setSummary(data);
      })
      .catch(() => {
        if (active) setError("Không thể tải dữ liệu analytics.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const gameData = useMemo(() => GAME_ORDER.map((game) => ({
    game: game.toUpperCase(),
    count: summary?.totalScoreDeltaByGame?.[game] ?? 0,
  })), [summary]);

  const totalEvents = useMemo(() => Object.values(summary?.totalEventsByType ?? {})
    .reduce((total, value) => total + Number(value), 0), [summary]);

  return (
    <PageLayout
      title="Analytics"
      subtitle="Admin · 30 ngày gần nhất"
      backTo="/"
      backLabel="← Home"
      actions={(
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadSummary}
            disabled={loading}
            className="rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-extrabold text-white/80 transition hover:border-zinc-500 hover:text-white disabled:opacity-50"
          >
            Làm mới
          </button>
          <button
            type="button"
            onClick={() => summary && downloadSummaryCsv(summary)}
            disabled={!summary || loading}
            className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-extrabold text-white transition hover:bg-violet-700 disabled:opacity-50"
          >
            Export CSV
          </button>
        </div>
      )}
    >
      {error ? (
        <Card className="border-rose-500/30 p-5 text-sm font-bold text-rose-300">{error}</Card>
      ) : null}

      {loading && !summary ? (
        <Card className="p-8 text-center text-sm font-bold text-white/50">Đang tải analytics…</Card>
      ) : null}

      {summary ? (
        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-4 max-[760px]:grid-cols-1">
            <Card className="p-5">
              <SectionTitle>Tổng events</SectionTitle>
              <div className="font-mono text-4xl font-black text-white">{totalEvents}</div>
            </Card>
            <Card className="p-5">
              <SectionTitle>Active owners hôm nay</SectionTitle>
              <div className="font-mono text-4xl font-black text-sky-300">
                {summary.dailyActiveOwners.at(-1)?.count ?? 0}
              </div>
            </Card>
            <Card className="p-5">
              <SectionTitle>Owners trong top</SectionTitle>
              <div className="font-mono text-4xl font-black text-violet-300">{summary.topActiveOwners.length}</div>
            </Card>
          </div>

          <div className="grid grid-cols-2 gap-5 max-[960px]:grid-cols-1">
            <Card className="min-w-0 p-5">
              <SectionTitle>Daily active owners</SectionTitle>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={summary.dailyActiveOwners} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                    <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
                    <XAxis dataKey="date" stroke="#71717a" tick={{ fontSize: 11 }} tickFormatter={(value) => value.slice(5)} interval={4} />
                    <YAxis stroke="#71717a" tick={{ fontSize: 11 }} allowDecimals={false} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "#a1a1aa" }} />
                    <Line type="monotone" dataKey="count" name="Active owners" stroke="#38bdf8" strokeWidth={3} dot={false} activeDot={{ r: 5 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="min-w-0 p-5">
              <SectionTitle>Score increases theo game</SectionTitle>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={gameData} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                    <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
                    <XAxis dataKey="game" stroke="#71717a" tick={{ fontSize: 12, fontWeight: 800 }} />
                    <YAxis stroke="#71717a" tick={{ fontSize: 11 }} allowDecimals={false} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "rgba(124,58,237,0.08)" }} />
                    <Bar dataKey="count" name="Score increases" fill="#8b5cf6" radius={[8, 8, 2, 2]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          <Card className="overflow-hidden">
            <div className="border-b border-zinc-800 px-5 pt-5">
              <SectionTitle>Top active owners</SectionTitle>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="bg-black/20 text-[11px] font-black uppercase tracking-[0.12em] text-white/45">
                  <tr><th className="px-5 py-3">#</th><th className="px-5 py-3">Owner</th><th className="px-5 py-3 text-right">Events</th></tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/80">
                  {summary.topActiveOwners.map((item, index) => (
                    <tr key={item.owner} className="text-white/80 hover:bg-white/[0.03]">
                      <td className="px-5 py-3 font-mono text-white/35">{index + 1}</td>
                      <td className="px-5 py-3 font-extrabold text-white">{item.owner}</td>
                      <td className="px-5 py-3 text-right font-mono font-black text-sky-300">{item.eventCount}</td>
                    </tr>
                  ))}
                  {summary.topActiveOwners.length === 0 ? (
                    <tr><td colSpan="3" className="px-5 py-8 text-center text-white/45">Chưa có event trong 30 ngày gần nhất.</td></tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      ) : null}
    </PageLayout>
  );
}
