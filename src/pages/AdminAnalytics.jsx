import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import {
  Table,
  pixel,
  proportional,
  useTablePagination,
  useTableSortable,
  useTableSortableState,
} from "@astryxdesign/core/Table";
import { Calendar } from "@astryxdesign/core/Calendar";
import { Text } from "@astryxdesign/core/Text";
import { useToast } from "@astryxdesign/core/Toast";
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
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import { summaryToCsv } from "../lib/analyticsCsv.js";
import {
  fetchAdminAnalyticsSummary,
  fetchAdminAuditCsv,
  fetchAdminBackup,
  fetchAdminOpsHealth,
  fetchAdminOpsMetrics,
  fetchMigrationState,
  fetchModerationOwners,
  runMigrations,
  updateModerationOwner,
} from "../lib/stateApi.js";

const GAME_ORDER = ["zzz", "gi", "hsr", "ww"];
const OWNER_PAGE_SIZE = 10;
const TOOLTIP_STYLE = {
  background: "rgba(9, 9, 11, 0.96)",
  border: "1px solid rgb(63 63 70)",
  borderRadius: "12px",
  color: "white",
};

function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function downloadSummaryCsv(summary) {
  downloadFile(`analytics-summary-${new Date().toISOString().slice(0, 10)}.csv`, `\uFEFF${summaryToCsv(summary)}`, "text/csv;charset=utf-8");
}

function MetricCard({ title, value, tone = "white", caption, onClick }) {
  const color = tone === "sky" ? "text-sky-300" : tone === "violet" ? "text-violet-300" : tone === "amber" ? "text-amber-200" : "text-white";
  return (
    <Card className={`min-h-[116px] p-5 ${onClick ? "cursor-pointer hover:bg-white/[.03]" : ""}`} onClick={onClick}>
      <SectionTitle>{title}</SectionTitle>
      <div className={`font-mono text-3xl font-bold ${color}`}>{value}</div>
      {caption ? <div className="mt-1.5 text-xs text-white/40">{caption}</div> : null}
    </Card>
  );
}

function EmptyState({ children }) {
  return <div className="cc-state py-6 text-sm">{children}</div>;
}

function AdminSection({ priority, title, description, actions, children }) {
  return (
    <section className="cc-admin-section">
      <div className="cc-admin-section__header">
        <div>
          <div className="cc-admin-section__kicker">Mức ưu tiên {priority}</div>
          <h2 className="cc-admin-section__title">{title}</h2>
          {description ? <p className="cc-admin-section__desc">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}

function DetailDisclosure({ title, description, children, defaultOpen = false }) {
  return (
    <details className="cc-admin-details" open={defaultOpen}>
      <summary>
        <div className="pr-8">
          <div className="text-sm font-black text-white">{title}</div>
          {description ? <div className="mt-1 text-xs font-semibold text-white/42">{description}</div> : null}
        </div>
      </summary>
      <div className="cc-admin-details__body">{children}</div>
    </details>
  );
}

export default function AdminAnalytics() {
  const [summary, setSummary] = useState(null);
  const [moderationOwners, setModerationOwners] = useState([]);
  const [opsHealth, setOpsHealth] = useState(null);
  const [opsMetrics, setOpsMetrics] = useState(null);
  const [migrationState, setMigrationState] = useState(null);
  const [opsLoading, setOpsLoading] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [ownerPage, setOwnerPage] = useState(1);
  const [filters, setFilters] = useState({ game: "", owner: "", startDate: "", endDate: "" });
  const [appliedFilters, setAppliedFilters] = useState(filters);
  const [activeTab, setActiveTab] = useState("analytics");
  const [confirmAction, setConfirmAction] = useState(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [dateRange, setDateRange] = useState({ start: "", end: "" });
  const toast = useToast();

  const loadModeration = useCallback(() => {
    fetchModerationOwners()
      .then((data) => setModerationOwners(Array.isArray(data?.owners) ? data.owners : []))
      .catch(() => setModerationOwners([]));
  }, []);

  const loadSummary = useCallback(() => {
    setLoading(true);
    setError("");
    return fetchAdminAnalyticsSummary(appliedFilters)
      .then((data) => {
        setSummary(data);
        setOwnerPage(1);
        toast({ body: "Đã làm mới thống kê.", uniqueID: "analytics-status" });
      })
      .catch(() => {
        const message = "Không thể tải dữ liệu thống kê.";
        setError(message);
        toast({ body: message, type: "error", uniqueID: "analytics-status" });
      })
      .finally(() => setLoading(false));
  }, [appliedFilters, toast]);

  useEffect(() => {
    const timer = window.setTimeout(() => setAppliedFilters(filters), 500);
    return () => window.clearTimeout(timer);
  }, [filters]);

  useEffect(() => {
    let active = true;
    fetchAdminAnalyticsSummary(appliedFilters)
      .then((data) => {
        if (active) setSummary(data);
      })
      .catch(() => {
        if (active) setError("Không thể tải dữ liệu thống kê.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [appliedFilters]);

  const loadOps = useCallback(() => {
    setOpsLoading(true);
    Promise.all([fetchAdminOpsHealth(), fetchMigrationState(), fetchAdminOpsMetrics()])
      .then(([health, migrations, metrics]) => {
        setOpsHealth(health);
        setMigrationState(migrations);
        setOpsMetrics(metrics);
      })
      .catch(() => {
        setOpsHealth(null);
        setMigrationState(null);
        setOpsMetrics(null);
      })
      .finally(() => setOpsLoading(false));
  }, []);

  useEffect(() => {
    loadModeration();
    Promise.resolve().then(loadOps);
  }, [loadModeration, loadOps]);



  const gameData = useMemo(() => GAME_ORDER.map((game) => ({
    game: game.toUpperCase(),
    count: summary?.totalScoreDeltaByGame?.[game] ?? 0,
  })), [summary]);

  const totalEvents = useMemo(() => Object.values(summary?.totalEventsByType ?? {})
    .reduce((total, value) => total + Number(value), 0), [summary]);

  const ownerRows = useMemo(() => (summary?.topActiveOwners ?? []).map((item, index) => ({
    ...item,
    rank: index + 1,
  })), [summary]);
  const { sortedData: sortedOwners, sortConfig } = useTableSortableState({
    data: ownerRows,
    defaultSort: [{ sortKey: "eventCount", direction: "descending" }],
    comparators: {
      rank: (a, b) => a.rank - b.rank,
      owner: (a, b) => a.owner.localeCompare(b.owner),
      eventCount: (a, b) => a.eventCount - b.eventCount,
    },
  });
  const sortPlugin = useTableSortable(sortConfig);
  const paginationPlugin = useTablePagination({
    page: ownerPage,
    onPageChange: setOwnerPage,
    totalItems: sortedOwners.length,
    pageSize: OWNER_PAGE_SIZE,
    size: "sm",
    position: "below",
    label: "Phân trang chủ tài khoản hoạt động",
  });
  const visibleOwners = useMemo(() => {
    const start = (ownerPage - 1) * OWNER_PAGE_SIZE;
    return sortedOwners.slice(start, start + OWNER_PAGE_SIZE);
  }, [ownerPage, sortedOwners]);
  const ownerColumns = useMemo(() => [
    { key: "rank", header: "#", width: pixel(64), sortable: true },
    {
      key: "owner",
      header: "Tài khoản",
      width: proportional(2),
      sortable: true,
      renderCell: (item) => <Text weight="bold">{item.owner}</Text>,
    },
    {
      key: "eventCount",
      header: "Sự kiện",
      width: proportional(1),
      align: "end",
      sortable: true,
      renderCell: (item) => <Text weight="bold" color="info">{item.eventCount}</Text>,
    },
  ], []);

  const exportCsv = useCallback(() => {
    if (!summary) return;
    downloadSummaryCsv(summary);
    toast({ body: "Đã xuất file thống kê CSV.", uniqueID: "analytics-export" });
  }, [summary, toast]);

  const exportAudit = useCallback(async () => {
    try {
      const csv = await fetchAdminAuditCsv(appliedFilters);
      downloadFile(`audit-events-${new Date().toISOString().slice(0, 10)}.csv`, csv, "text/csv;charset=utf-8");
      toast({ body: "Đã xuất audit CSV.", uniqueID: "ops-export" });
    } catch {
      toast({ body: "Không thể xuất audit CSV.", type: "error", uniqueID: "ops-export" });
    }
  }, [appliedFilters, toast]);

  const exportBackup = useCallback(async () => {
    try {
      const backup = await fetchAdminBackup(appliedFilters);
      downloadFile(`character-counter-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(backup, null, 2), "application/json;charset=utf-8");
      toast({ body: "Đã xuất backup JSON.", uniqueID: "ops-backup" });
    } catch {
      toast({ body: "Không thể xuất backup.", type: "error", uniqueID: "ops-backup" });
    }
  }, [appliedFilters, toast]);

  const runMigrationNow = useCallback(async () => {
    try {
      await runMigrations();
      toast({ body: "Đã ghi nhận migration hiện tại.", uniqueID: "ops-migration" });
      loadOps();
    } catch {
      toast({ body: "Không thể chạy migration.", type: "error", uniqueID: "ops-migration" });
    }
  }, [loadOps, toast]);

  const updateOwnerAccess = async (owner, patch) => {
    try {
      await updateModerationOwner(owner.username, { moderationNote: owner.moderationNote || "", ...patch });
      toast({ body: `Đã cập nhật ${owner.username}.`, uniqueID: "moderation-update" });
      loadModeration();
    } catch {
      toast({ body: "Không thể cập nhật RBAC/moderation.", type: "error", uniqueID: "moderation-update" });
    }
  };

  const setOwnerStatus = (owner, status) => updateOwnerAccess(owner, { status });
  const setOwnerRole = (owner, role) => updateOwnerAccess(owner, { role });

  // Date range display label
  const dateLabel = dateRange.start && dateRange.end
    ? `${dateRange.start} → ${dateRange.end}`
    : dateRange.start
    ? `Từ ${dateRange.start}`
    : "Chọn khoảng thời gian";

  return (
    <>
    <PageLayout
      title="Thống kê"
      subtitle={`Quản trị · ${summary?.filters?.startDate || "30 ngày"} → ${summary?.filters?.endDate || "hiện tại"}`}
      backTo="/"
      backLabel="← Trang chủ"
      actions={(
        <div className="flex items-center gap-2">
          <Button onClick={() => { loadSummary(); loadModeration(); loadOps(); }} label="Làm mới" isDisabled={loading} isLoading={loading} />
          <Button onClick={exportCsv} label="Xuất CSV" variant="primary" isDisabled={!summary || loading} />
        </div>
      )}
    >
      {/* Tab bar */}
      <div className="mb-5 flex gap-1 rounded-xl bg-black/20 p-1" role="tablist" aria-label="Khu vực quản trị">
        {[["analytics", "Phân tích"], ["operations", "Vận hành"], ["accounts", "Tài khoản"]].map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={activeTab === id} className={`rounded-lg px-4 py-2 text-sm font-semibold ${activeTab === id ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"}`} onClick={() => setActiveTab(id)}>{label}</button>
        ))}
      </div>

      {error ? <div className="cc-state cc-state--error" role="alert">{error}</div> : null}
      {loading && !summary ? <div className="grid grid-cols-4 gap-4" role="status" aria-live="polite">{Array.from({ length: 4 }, (_, index) => <div key={index} className="h-28 animate-pulse rounded-2xl bg-white/5" />)}</div> : null}

      {/* Analytics filter bar */}
      {activeTab === "analytics" ? (
        <AdminSection
          priority="00"
          title="Phạm vi đọc dữ liệu"
          description="Đặt filter trước, sau đó trang đi từ tín hiệu quyết định nhanh đến biểu đồ xu hướng và chi tiết drill-down."
        >
          <div className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1 text-xs font-bold uppercase tracking-[0.1em] text-zinc-500">
              Game
              <select
                value={filters.game}
                onChange={(e) => setFilters((prev) => ({ ...prev, game: e.target.value }))}
                className="rounded-lg border border-zinc-800 bg-black/30 px-3 py-2 text-sm normal-case text-white"
              >
                <option value="">Tất cả</option>
                {GAME_ORDER.map((game) => <option key={game} value={game}>{game.toUpperCase()}</option>)}
              </select>
            </label>

            <label className="grid gap-1 text-xs font-bold uppercase tracking-[0.1em] text-zinc-500">
              Tài khoản
              <input
                value={filters.owner}
                onChange={(e) => setFilters((prev) => ({ ...prev, owner: e.target.value }))}
                className="rounded-lg border border-zinc-800 bg-black/30 px-3 py-2 text-sm normal-case text-white"
                placeholder="username"
              />
            </label>

            <div className="grid gap-1 text-xs font-bold uppercase tracking-[0.1em] text-zinc-500">
              Khoảng thời gian
              <div className="relative">
                <button
                  type="button"
                  className="flex h-[38px] min-w-[230px] items-center gap-2 rounded-lg border border-zinc-800 bg-black/30 px-3 text-sm normal-case text-white hover:border-zinc-600"
                  onClick={() => setCalendarOpen((o) => !o)}
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-zinc-400" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <rect x="3" y="4" width="18" height="17" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" />
                  </svg>
                  <span className={dateRange.start ? "text-white" : "text-zinc-500"}>{dateLabel}</span>
                  {(dateRange.start || dateRange.end) ? (
                    <button
                      type="button"
                      className="ml-auto text-zinc-500 hover:text-zinc-200"
                      onClick={(e) => { e.stopPropagation(); setDateRange({ start: "", end: "" }); setFilters((prev) => ({ ...prev, startDate: "", endDate: "" })); }}
                      aria-label="Xóa khoảng ngày"
                    >×</button>
                  ) : null}
                </button>

                {calendarOpen ? (
                  <div className="absolute left-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-white/10 bg-zinc-900 shadow-2xl">
                    <Calendar
                      mode="range"
                      value={dateRange}
                      onChange={(range) => {
                        setDateRange(range);
                        setFilters((prev) => ({ ...prev, startDate: range.start || "", endDate: range.end || "" }));
                        if (range.start && range.end) setCalendarOpen(false);
                      }}
                    />
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </AdminSection>
      ) : null}

      {/* Operations bar */}
      {activeTab === "operations" ? (
        <AdminSection
          priority="01"
          title="Trạng thái vận hành cần quyết định"
          description={`DB ${opsHealth?.db || "unknown"} · schema ${migrationState?.currentVersion || "unknown"} → ${migrationState?.expectedVersion || "expected"} · p95 ${opsMetrics?.latency?.p95Ms ?? 0}ms · 5xx ${opsMetrics?.statusBuckets?.["5xx"] ?? 0}`}
          actions={(
            <>
              <Button label="Xuất audit CSV" onClick={exportAudit} />
              <Button label="Xuất backup nhạy cảm" onClick={() => setConfirmAction({ type: "backup" })} />
              <Button label={migrationState?.pending ? "Chạy migration" : "Ghi nhận schema"} onClick={() => setConfirmAction({ type: "migration" })} isLoading={opsLoading} />
            </>
          )}
        >
          <div className="grid grid-cols-4 gap-3 text-xs max-[760px]:grid-cols-2 max-[520px]:grid-cols-1">
            <div className="rounded-xl border border-zinc-800 bg-black/20 p-3"><div className="text-white/40">Database</div><div className="font-mono text-lg font-bold text-white">{opsHealth?.db || "unknown"}</div></div>
            <div className="rounded-xl border border-zinc-800 bg-black/20 p-3"><div className="text-white/40">Schema</div><div className="font-mono text-lg font-bold text-white">{migrationState?.pending ? "pending" : "ok"}</div></div>
            <div className="rounded-xl border border-zinc-800 bg-black/20 p-3"><div className="text-white/40">P95 latency</div><div className="font-mono text-lg font-bold text-white">{opsMetrics?.latency?.p95Ms ?? 0}ms</div></div>
            <div className="rounded-xl border border-zinc-800 bg-black/20 p-3"><div className="text-white/40">5xx</div><div className="font-mono text-lg font-bold text-white">{opsMetrics?.statusBuckets?.["5xx"] ?? 0}</div></div>
          </div>
        </AdminSection>
      ) : null}

      {summary ? (
        <div className="space-y-7">
          {/* Metric tiles */}
          {activeTab === "analytics" ? (
            <AdminSection priority="01" title="Tổng quan quyết định nhanh" description="Các số này trả lời trước: hệ thống có hoạt động, người dùng hôm nay còn dùng không, retention có giữ được không và có tín hiệu rủi ro không.">
              <div className="grid grid-cols-4 gap-4 max-lg:grid-cols-2 max-sm:grid-cols-1">
                <MetricCard title="Tổng sự kiện" value={totalEvents} />
                <MetricCard title="Tài khoản hôm nay" value={summary.dailyActiveOwners.at(-1)?.count ?? 0} tone="sky" />
                <MetricCard title="Retention 7 ngày" value={`${summary.retention?.cohorts?.[0]?.retentionRate ?? 0}%`} tone="violet" caption={`${summary.retention?.cohorts?.[0]?.retained ?? 0}/${summary.retention?.cohorts?.[0]?.owners ?? 0} tài khoản`} />
                <MetricCard title="Tín hiệu rủi ro" value={summary.moderationSignals?.filter((item) => item.riskScore > 0).length ?? 0} tone="amber" />
              </div>
            </AdminSection>
          ) : null}

          {/* Charts */}
          {activeTab === "analytics" ? (
            <AdminSection priority="02" title="Xu hướng chính" description="Biểu đồ nằm sau KPI tổng quan để admin đọc hướng thay đổi, không phải bị đẩy vào bảng chi tiết ngay từ đầu.">
              <div className="grid grid-cols-2 gap-5 max-xl:grid-cols-1">
              <Card className="min-w-0 p-6">
                <SectionTitle>Tài khoản hoạt động theo ngày</SectionTitle>
                <div className="h-64 w-full mt-3">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={summary.dailyActiveOwners} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                      <CartesianGrid stroke="rgba(196,181,253,0.11)" vertical={false} />
                      <XAxis dataKey="date" stroke="#a8a3b3" tick={{ fontSize: 12 }} tickFormatter={(value) => value.slice(5)} interval={4} />
                      <YAxis stroke="#a8a3b3" tick={{ fontSize: 12 }} allowDecimals={false} />
                      <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "#a1a1aa" }} />
                      <Line type="monotone" dataKey="count" name="Tài khoản hoạt động" stroke="#8b5cf6" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card className="min-w-0 p-6">
                <SectionTitle>Lượt tăng bộ đếm theo game</SectionTitle>
                <div className="h-64 w-full mt-3">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={gameData} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                      <CartesianGrid stroke="rgba(196,181,253,0.11)" vertical={false} />
                      <XAxis dataKey="game" stroke="#a8a3b3" tick={{ fontSize: 12, fontWeight: 800 }} />
                      <YAxis stroke="#a8a3b3" tick={{ fontSize: 12 }} allowDecimals={false} />
                      <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "rgba(124,58,237,0.08)" }} />
                      <Bar dataKey="count" name="Lượt tăng" fill="#8b5cf6" radius={[6, 6, 2, 2]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
              </div>
            </AdminSection>
          ) : null}

          {/* Top accounts + moderation signals */}
          {activeTab === "analytics" ? (
            <DetailDisclosure title="Chi tiết drill-down" description="Mở khi cần truy nguyên owner hoạt động mạnh hoặc kiểm tra moderation signal. Mặc định thu lại để trang không bị dày.">
              <div className="grid grid-cols-2 gap-5 max-lg:grid-cols-1">
              <Card className="overflow-hidden">
                <div className="border-b border-violet-200/10 px-6 py-5"><SectionTitle>Top tài khoản hoạt động</SectionTitle></div>
                <Table data={visibleOwners} columns={ownerColumns} idKey="owner" density="balanced" dividers="rows" hasHover plugins={{ sort: sortPlugin, pagination: paginationPlugin }} emptyState="Chưa có sự kiện trong khoảng lọc." />
              </Card>

              <Card className="p-6">
                <SectionTitle>Tín hiệu moderation</SectionTitle>
                <div className="mt-4 max-h-[360px] space-y-2 overflow-auto pr-1">
                  {(summary.moderationSignals ?? []).slice(0, 10).map((item) => (
                    <div key={item.owner} className="rounded-xl border border-zinc-800 bg-black/20 px-3 py-2 text-xs text-white/60">
                      <div className="flex items-center justify-between gap-2"><span className="font-bold text-white/85">{item.owner}</span><span className="font-mono font-bold text-amber-200">risk {item.riskScore}</span></div>
                      <div className="mt-1">events {item.eventCount} · reset-like {item.resetLikeCount} · OBS {item.obsViewCount}</div>
                    </div>
                  ))}
                  {summary.moderationSignals?.length === 0 ? <EmptyState>Chưa có tín hiệu rủi ro.</EmptyState> : null}
                </div>
              </Card>
              </div>
            </DetailDisclosure>
          ) : null}

          {/* Accounts management */}
          {activeTab === "accounts" ? (
            <AdminSection priority="01" title="Quản trị tài khoản" description="Chỉ giữ danh sách và hành động chính ở tab này; analytics và ops không lẫn vào luồng xử lý account.">
              <Card className="p-6">
              <SectionTitle>Danh sách tài khoản</SectionTitle>
              <div className="mt-4 grid gap-2">
                {moderationOwners.map((owner) => (
                  <div key={owner.username} className="grid grid-cols-[1fr_auto] items-start gap-3 rounded-xl border border-zinc-800 bg-black/20 p-3 max-[760px]:grid-cols-1">
                    <div>
                      <div className="font-bold text-white">{owner.username} <span className="ml-2 text-xs text-white/35">{owner.role}</span></div>
                      <div className="text-xs text-white/45">Trạng thái: {owner.status === "suspended" ? "tạm khóa" : owner.status === "limited" ? "giới hạn" : "đang hoạt động"}</div>
                    </div>
                    <div className="flex flex-wrap justify-end gap-2 max-[760px]:justify-start">
                      <button type="button" className="rounded-lg border border-emerald-400/30 px-3 py-1.5 text-xs font-semibold text-emerald-200" onClick={() => setOwnerStatus(owner, "active")}>Mở</button>
                      <button type="button" className="rounded-lg border border-amber-400/30 px-3 py-1.5 text-xs font-semibold text-amber-100" onClick={() => setOwnerStatus(owner, "limited")}>Giới hạn</button>
                      <button type="button" className="rounded-lg border border-rose-400/30 px-3 py-1.5 text-xs font-semibold text-rose-200" onClick={() => setConfirmAction({ type: "suspend", owner })}>Khóa</button>
                      <label className="flex items-center gap-2 text-xs text-slate-400">Vai trò
                        <select value={owner.role} onChange={(event) => setOwnerRole(owner, event.target.value)} className="rounded-lg border border-zinc-700 bg-black/30 px-2 py-1.5 text-xs text-white">
                          {["streamer", "analyst", "moderator", "operator"].map((role) => <option key={role} value={role}>{role}</option>)}
                        </select>
                      </label>
                    </div>
                  </div>
                ))}
                {moderationOwners.length === 0 ? <EmptyState>Không tải được danh sách tài khoản hoặc chưa có user.</EmptyState> : null}
              </div>
              </Card>
            </AdminSection>
          ) : null}

          {/* Operations metrics */}
          {activeTab === "operations" && opsMetrics ? (
            <DetailDisclosure title="Runtime metrics chi tiết" description="Các chỉ số request thô được đặt sau health summary để không cạnh tranh với quyết định migration/backup." defaultOpen>
              <Card className="p-5">
              <SectionTitle>Runtime metrics</SectionTitle>
              <div className="mt-3 grid grid-cols-4 gap-3 text-xs max-[760px]:grid-cols-2 max-[520px]:grid-cols-1">
                <div className="rounded-xl border border-zinc-800 bg-black/20 p-3"><div className="text-white/40">Requests</div><div className="font-mono text-lg font-bold text-white">{opsMetrics.totalRequests}</div></div>
                <div className="rounded-xl border border-zinc-800 bg-black/20 p-3"><div className="text-white/40">In-flight</div><div className="font-mono text-lg font-bold text-white">{opsMetrics.inFlight}</div></div>
                <div className="rounded-xl border border-zinc-800 bg-black/20 p-3"><div className="text-white/40">P95 latency</div><div className="font-mono text-lg font-bold text-white">{opsMetrics.latency?.p95Ms ?? 0}ms</div></div>
                <div className="rounded-xl border border-zinc-800 bg-black/20 p-3"><div className="text-white/40">5xx</div><div className="font-mono text-lg font-bold text-white">{opsMetrics.statusBuckets?.["5xx"] ?? 0}</div></div>
              </div>
              </Card>
            </DetailDisclosure>
          ) : null}
        </div>
      ) : null}

      {!loading && !error && summary && totalEvents === 0 ? <div className="cc-state mt-5">Chưa có dữ liệu thống kê trong khoảng lọc.</div> : null}
    </PageLayout>

    <ConfirmDialog
      open={Boolean(confirmAction)}
      title={confirmAction?.type === "migration" ? "Xác nhận migration production" : confirmAction?.type === "backup" ? "Xuất dữ liệu backup nhạy cảm?" : `Khóa tài khoản ${confirmAction?.owner?.username || ""}?`}
      body={confirmAction?.type === "migration" ? "Migration có thể thay đổi schema và ảnh hưởng toàn bộ người dùng. Chỉ tiếp tục khi đã có backup và kế hoạch rollback." : confirmAction?.type === "backup" ? "File backup có thể chứa dữ liệu của nhiều tài khoản. Hãy lưu trữ và chia sẻ theo chính sách bảo mật." : "Tài khoản sẽ mất quyền sử dụng ứng dụng ngay lập tức."}
      confirmLabel={confirmAction?.type === "migration" ? "Chạy migration" : confirmAction?.type === "backup" ? "Xuất backup" : "Khóa tài khoản"}
      cancelLabel="Hủy"
      onCancel={() => setConfirmAction(null)}
      onConfirm={async () => {
        const action = confirmAction;
        setConfirmAction(null);
        if (action?.type === "migration") await runMigrationNow();
        if (action?.type === "backup") await exportBackup();
        if (action?.type === "suspend") await setOwnerStatus(action.owner, "suspended");
      }}
    />
    </>
  );
}
