import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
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
import Card from "@/shared/components/Card.jsx";
import AdminShell from "@/features/shell/AdminShell.jsx";
import SectionTitle from "@/shared/components/SectionTitle.jsx";
import ConfirmDialog from "@/shared/components/ConfirmDialog.jsx";
import StateMessage from "@/shared/components/StateMessage.jsx";
import { Button } from "@/shared/components/UiPrimitives.jsx";
import { summaryToCsv } from "./analyticsCsv.js";
import {
  fetchAdminAnalyticsSummary,
  fetchAdminBackup,
  fetchAdminOpsHealth,
  fetchModerationOwners,
  updateModerationOwner,
} from "@/shared/api/adminApi.js";
import { GAME_IDS } from "@/shared/lib/games/registry.js";
import { useGame } from "@/shared/lib/games/GameContext.jsx";
import { useSessionState } from "@/shared/lib/sessionState.js";
import { PRIVATE_CAPABILITIES } from "@/shared/lib/privateAccess.js";
import { useAuth } from "@/features/auth/AuthProvider.jsx";

const OWNER_PAGE_SIZE = 10;
const TOOLTIP_STYLE = {
  background: "rgba(9, 9, 11, 0.96)",
  border: "1px solid rgb(63 63 70)",
  borderRadius: "12px",
  color: "white",
};
const NUMBER_FORMAT = new Intl.NumberFormat("vi-VN");
const formatNumber = (value) => NUMBER_FORMAT.format(Number(value) || 0);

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

function MetricCard({ title, value, tone = "white", caption, context, trend, warning, risks = [], onClick, help }) {
  const color = tone === "sky" ? "text-sky-300" : tone === "violet" ? "text-violet-300" : tone === "amber" ? "text-amber-200" : "text-white";
  return (
    <Card className={`cc-metric-card min-h-[132px] ${onClick ? "cursor-pointer hover:bg-white/[.03]" : ""}`} onClick={onClick}>
      <SectionTitle><span title={help}>{title}{help ? <span className="ml-1 text-xs text-white/35" aria-hidden="true">ⓘ</span> : null}</span></SectionTitle>
      <div className={`font-mono text-3xl font-bold ${color}`}>{value}</div>
      {caption ? <div className="mt-1.5 text-xs text-white/55">{caption}</div> : null}
      {context ? <div className="mt-2 text-[11px] font-semibold text-white/48">{context}</div> : null}
      {trend ? <div className={`mt-2 inline-flex rounded-full border px-2 py-1 text-[11px] font-bold ${trend.startsWith("+") ? "border-emerald-300/20 bg-emerald-400/10 text-emerald-200" : trend.startsWith("-") ? "border-rose-300/20 bg-rose-400/10 text-rose-200" : "border-white/10 bg-white/[0.035] text-white/62"}`}>{trend}</div> : null}
      {warning ? <div className="mt-2 rounded-lg border border-amber-300/20 bg-amber-400/10 px-2 py-1.5 text-[11px] font-semibold text-amber-100">{warning}</div> : null}
      {risks.length ? (
        <details className="cc-risk-peek mt-2">
          <summary>{risks.length} rủi ro cần xem</summary>
          <div className="mt-2 space-y-1.5">
            {risks.slice(0, 3).map((item) => (
              <div key={item.owner} className="flex items-center justify-between gap-2 rounded-lg bg-black/25 px-2 py-1 text-[11px]">
                <span className="truncate text-white/72">{item.owner}</span>
                <span className="font-mono text-amber-200">risk {item.riskScore}</span>
              </div>
            ))}
          </div>
        </details>
      ) : null}
    </Card>
  );
}

function ChartFrame({ title, loading, error, empty, children }) {
  return (
    <Card className="cc-chart-card min-w-0 p-6">
      <SectionTitle>{title}</SectionTitle>
      <div className="mt-3 h-64 w-full">
        {loading ? <StateMessage type="loading" title="Đang tải dữ liệu biểu đồ…" className="h-full" compact /> : null}
        {!loading && error ? <StateMessage type="error" title="Không thể tải dữ liệu biểu đồ." className="h-full" compact /> : null}
        {!loading && !error && empty ? <StateMessage type="empty" title="Chưa có dữ liệu trong khoảng thời gian này" className="h-full" compact /> : null}
        {!loading && !error && !empty ? children : null}
      </div>
    </Card>
  );
}

function AdminSection({ priority, title, description, actions, children }) {
  return (
    <section className="cc-admin-section">
      <div className="cc-admin-section__header">
        <div>
          <div className="cc-admin-section__kicker">Mức cảnh báo {priority}</div>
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

export default function AdminAnalyticsScreen() {
  const { hasPrivateCapability } = useAuth();
  const canViewAnalytics = hasPrivateCapability(PRIVATE_CAPABILITIES.ANALYTICS);
  const canManageAccounts = hasPrivateCapability(PRIVATE_CAPABILITIES.CONTROL);
  const canViewOperations = hasPrivateCapability(PRIVATE_CAPABILITIES.OPERATIONS);
  const allowedTabs = [
    canViewAnalytics && ["analytics", "Phân tích"],
    canViewOperations && ["operations", "Vận hành & Backup"],
    canManageAccounts && ["accounts", "Tài khoản"],
  ].filter(Boolean);
  const [searchParams, setSearchParams] = useSearchParams();
  const { gameId, setGameId } = useGame();
  const [summary, setSummary] = useState(null);
  const [moderationOwners, setModerationOwners] = useState([]);
  const [opsHealth, setOpsHealth] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(canViewAnalytics);
  const [ownerPage, setOwnerPage] = useState(1);
  const [filters, setFilters] = useSessionState("cc-admin-analytics-filters", { game: gameId, owner: "", startDate: "", endDate: "" });
  const [appliedOwner, setAppliedOwner] = useState("");
  const [savedTab, setSavedTab] = useSessionState("cc-admin-analytics-tab", "analytics");
  const requestedTab = searchParams.get("section");
  const activeTab = allowedTabs.some(([id]) => id === requestedTab)
    ? requestedTab
    : allowedTabs.some(([id]) => id === savedTab) ? savedTab : allowedTabs[0]?.[0] || "analytics";
  const [confirmAction, setConfirmAction] = useState(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [dateRange, setDateRange] = useState({ start: "", end: "" });
  const calendarRef = useRef(null);
  const toast = useToast();
  const selectTab = (tab) => {
    if (!allowedTabs.some(([id]) => id === tab)) return;
    setSavedTab(tab);
    setSearchParams((current) => { const next = new URLSearchParams(current); next.set("section", tab); return next; });
  };

  useEffect(() => {
    setFilters((current) => current.game === gameId ? current : { ...current, game: gameId });
  }, [gameId, setFilters]);

  const loadModeration = useCallback(() => {
    fetchModerationOwners()
      .then((data) => setModerationOwners(Array.isArray(data?.owners) ? data.owners : []))
      .catch(() => setModerationOwners([]));
  }, []);

  const appliedFilters = useMemo(() => ({ game: filters.game, owner: appliedOwner, startDate: filters.startDate, endDate: filters.endDate }), [appliedOwner, filters.endDate, filters.game, filters.startDate]);
  const loadSummary = useCallback((notify = false) => {
    setLoading(true);
    setError("");
    return fetchAdminAnalyticsSummary(appliedFilters)
      .then((data) => {
        setSummary(data);
        setOwnerPage(1);
        if (notify) toast({ body: "Đã làm mới thống kê.", uniqueID: "analytics-status" });
      })
      .catch(() => {
        const message = "Không thể tải dữ liệu thống kê.";
        setError(message);
        if (notify) toast({ body: message, type: "error", uniqueID: "analytics-status" });
      })
      .finally(() => setLoading(false));
  }, [appliedFilters, toast]);

  useEffect(() => {
    const timer = window.setTimeout(() => setAppliedOwner(filters.owner), 500);
    return () => window.clearTimeout(timer);
  }, [filters.owner]);

  useEffect(() => {
    if (!canViewAnalytics) return;
    Promise.resolve().then(() => loadSummary());
  }, [appliedFilters, canViewAnalytics, loadSummary]);

  useEffect(() => {
    if (!calendarOpen) return undefined;
    const closeWhenOutside = (event) => { if (!calendarRef.current?.contains(event.target)) setCalendarOpen(false); };
    const closeOnEscape = (event) => { if (event.key === "Escape") setCalendarOpen(false); };
    document.addEventListener("mousedown", closeWhenOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => { document.removeEventListener("mousedown", closeWhenOutside); document.removeEventListener("keydown", closeOnEscape); };
  }, [calendarOpen]);

  const loadOps = useCallback(() => {
    fetchAdminOpsHealth()
      .then(setOpsHealth)
      .catch(() => setOpsHealth(null));
  }, []);

  useEffect(() => {
    if (canManageAccounts) loadModeration();
    if (canViewOperations) Promise.resolve().then(loadOps);
  }, [canManageAccounts, canViewOperations, loadModeration, loadOps]);



  const gameData = useMemo(() => GAME_IDS.map((game) => ({
    game: game.toUpperCase(),
    count: summary?.totalScoreByGame?.[game] ?? 0,
  })), [summary]);

  const scoreSnapshotCount = Number(summary?.scoreSnapshotCount ?? 0);
  const latestSnapshotOwners = summary?.dailySnapshotOwners?.at(-1)?.count ?? 0;
  const hasDailySnapshotData = Boolean(summary?.dailySnapshotOwners?.some((item) => Number(item.count) > 0));
  const hasGameData = Boolean(gameData.some((item) => Number(item.count) > 0));

  const ownerRows = useMemo(() => (summary?.highestScoreAccounts ?? []).map((item, index) => ({
    ...item,
    rank: index + 1,
  })), [summary]);
  const { sortedData: sortedOwners, sortConfig } = useTableSortableState({
    data: ownerRows,
    defaultSort: [{ sortKey: "scoreTotal", direction: "descending" }],
    comparators: {
      rank: (a, b) => a.rank - b.rank,
      owner: (a, b) => a.owner.localeCompare(b.owner),
      scoreTotal: (a, b) => a.scoreTotal - b.scoreTotal,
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
      key: "scoreTotal",
      header: "Tổng điểm",
      width: proportional(1),
      align: "end",
      sortable: true,
      renderCell: (item) => <Text weight="bold" color="info">{formatNumber(item.scoreTotal)}</Text>,
    },
  ], []);

  const exportCsv = useCallback(() => {
    if (!summary) return;
    downloadSummaryCsv(summary);
    toast({ body: "Đã xuất file thống kê CSV.", uniqueID: "analytics-export" });
  }, [summary, toast]);

  const exportBackup = useCallback(async () => {
    try {
      const backup = await fetchAdminBackup(appliedFilters);
      downloadFile(`character-counter-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(backup, null, 2), "application/json;charset=utf-8");
      toast({ body: "Đã xuất backup JSON.", uniqueID: "ops-backup" });
    } catch {
      toast({ body: "Không thể xuất backup.", type: "error", uniqueID: "ops-backup" });
    }
  }, [appliedFilters, toast]);

  const updateOwnerAccess = async (owner, patch) => {
    try {
      await updateModerationOwner(owner.username, { moderationNote: owner.moderationNote || "", ...patch });
      toast({ body: `Đã cập nhật ${owner.username}.`, uniqueID: "moderation-update" });
      loadModeration();
    } catch {
      toast({ body: "Không thể cập nhật RBAC/moderation.", type: "error", uniqueID: "moderation-update" });
    }
  };

  const requestOwnerStatus = (owner, status) => setConfirmAction({ type: "owner-access", owner, patch: { status }, title: status === "suspended" ? "Khóa tài khoản?" : "Mở lại tài khoản?" });
  const requestOwnerRole = (owner, role) => { if (role !== owner.role) setConfirmAction({ type: "owner-access", owner, patch: { role }, title: `Đổi vai trò của ${owner.username}?` }); };

  // Date range display label
  const dateLabel = dateRange.start && dateRange.end
    ? `${dateRange.start} → ${dateRange.end}`
    : dateRange.start
    ? `Từ ${dateRange.start}`
    : "Chọn khoảng thời gian";

  return (
    <>
    <AdminShell
      title={activeTab === "operations" ? "Vận hành & Backup" : activeTab === "accounts" ? "Quản lý tài khoản" : "Thống kê"}
      subtitle={activeTab === "analytics" ? `Quản trị · ${summary?.filters?.startDate || "30 ngày"} → ${summary?.filters?.endDate || "hiện tại"}` : "Quản trị hệ thống"}
      actions={(
        <div className="flex items-center gap-2">
          {canViewAnalytics ? <Button onClick={() => loadSummary(true)} label="Làm mới" isDisabled={loading} isLoading={loading} /> : null}
          {canViewAnalytics ? <Button onClick={exportCsv} label="Xuất CSV" variant="primary" isDisabled={!summary || loading} /> : null}
          {canManageAccounts ? <Button onClick={loadModeration} label="Làm mới tài khoản" isDisabled={loading} /> : null}
          {canViewOperations ? <Button onClick={loadOps} label="Làm mới vận hành" /> : null}
        </div>
      )}
    >
      {/* Tab bar */}
      <div className="mb-5 flex gap-1 rounded-xl bg-black/20 p-1" role="tablist" aria-label="Khu vực quản trị">
        {allowedTabs.map(([id, label]) => (
          <button key={id} id={`admin-tab-${id}`} type="button" role="tab" aria-selected={activeTab === id} aria-controls="admin-active-panel" tabIndex={activeTab === id ? 0 : -1} className={`rounded-lg px-4 py-2 text-sm font-semibold ${activeTab === id ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"}`} onClick={() => selectTab(id)} onKeyDown={(event) => { if (!["ArrowRight", "ArrowLeft"].includes(event.key)) return; event.preventDefault(); const tabs = allowedTabs.map(([tab]) => tab); const next = tabs[(tabs.indexOf(id) + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length]; document.getElementById(`admin-tab-${next}`)?.focus(); selectTab(next); }}>{label}</button>
        ))}
      </div>

      {activeTab === "analytics" && error ? <StateMessage type="error" title="Không thể tải thống kê" description={error} className="mt-5" /> : null}
      {activeTab === "analytics" && loading && !summary ? <div className="grid grid-cols-4 gap-4" role="status" aria-live="polite">{Array.from({ length: 4 }, (_, index) => <div key={index} className="h-28 animate-pulse rounded-2xl bg-white/5" />)}</div> : null}

      <div id="admin-active-panel" role="tabpanel" aria-labelledby={`admin-tab-${activeTab}`} tabIndex={0}>

      {/* Analytics filter bar */}
      {activeTab === "analytics" ? (
        <AdminSection
          priority="00"
          title="Phạm vi đọc dữ liệu"
      description="Chọn bộ lọc để xem cảnh báo cần xử lý, xu hướng sử dụng và danh sách chi tiết."
        >
          <div className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1 text-xs font-bold tracking-[0.04em] text-zinc-400">
              Game
              <select
                value={filters.game}
                onChange={(e) => { setGameId(e.target.value); setFilters((prev) => ({ ...prev, game: e.target.value })); }}
                className="rounded-lg border border-zinc-800 bg-black/30 px-3 py-2 text-sm normal-case text-white"
              >
                <option value="">Tất cả</option>
                {GAME_IDS.map((game) => <option key={game} value={game}>{game.toUpperCase()}</option>)}
              </select>
            </label>

            <label className="grid gap-1 text-xs font-bold tracking-[0.04em] text-zinc-400">
              Tài khoản
              <input
                value={filters.owner}
                onChange={(e) => setFilters((prev) => ({ ...prev, owner: e.target.value }))}
                className="rounded-lg border border-zinc-800 bg-black/30 px-3 py-2 text-sm normal-case text-white"
                placeholder="username"
              />
            </label>

            <div className="grid gap-1 text-xs font-bold tracking-[0.04em] text-zinc-400">
              Khoảng thời gian
              <div ref={calendarRef} className="relative">
                <div className="flex h-[38px] min-w-[230px] items-center gap-2 rounded-lg border border-zinc-800 bg-black/30 px-3 text-sm normal-case text-white hover:border-zinc-600">
                  <button type="button" className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={() => setCalendarOpen((o) => !o)}>
                  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-zinc-400" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <rect x="3" y="4" width="18" height="17" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" />
                  </svg>
                  <span className={dateRange.start ? "text-white" : "text-zinc-500"}>{dateLabel}</span>
                  </button>
                  {(dateRange.start || dateRange.end) ? (
                    <button
                      type="button"
                      className="ml-auto text-zinc-500 hover:text-zinc-200"
                      onClick={(e) => { e.stopPropagation(); setDateRange({ start: "", end: "" }); setFilters((prev) => ({ ...prev, startDate: "", endDate: "" })); }}
                      aria-label="Xóa khoảng ngày"
                    >×</button>
                  ) : null}
                </div>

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
          description={`DB ${opsHealth?.db || "unknown"} · schema v${opsHealth?.schemaVersion ?? 2} · collections ${Object.keys(opsHealth?.collections ?? {}).length || "—"}`}
          actions={(
            <>
              <Button label="Xuất backup nhạy cảm" onClick={() => setConfirmAction({ type: "backup" })} />
            </>
          )}
        >
          <div className="grid grid-cols-4 gap-3 text-xs max-[760px]:grid-cols-2 max-[520px]:grid-cols-1">
            <div className="rounded-xl border border-zinc-800 bg-black/20 p-3"><div className="text-white/40">Database</div><div className="font-mono text-lg font-bold text-white">{opsHealth?.db || "unknown"}</div></div>
            <div className="rounded-xl border border-zinc-800 bg-black/20 p-3"><div className="text-white/40">Schema</div><div className="font-mono text-lg font-bold text-white">v{opsHealth?.schemaVersion ?? "—"}</div></div>
            <div className="rounded-xl border border-zinc-800 bg-black/20 p-3"><div className="text-white/40">Collections</div><div className="font-mono text-lg font-bold text-white">{Object.keys(opsHealth?.collections ?? {}).length || "—"}</div></div>
            <div className="rounded-xl border border-zinc-800 bg-black/20 p-3"><div className="text-white/40">Trạng thái</div><div className="font-mono text-lg font-bold text-white">{opsHealth?.ok ? "OK" : "—"}</div></div>
          </div>
        </AdminSection>
      ) : null}

      {summary || activeTab === "accounts" ? (
        <div className="space-y-7">
          {/* Metric tiles */}
          {activeTab === "analytics" ? (
            <AdminSection priority="01" title="Tổng quan snapshot điểm" description="Các số liệu phản ánh snapshot điểm được lưu trong khoảng thời gian đang lọc.">
              <div className="grid grid-cols-4 gap-4 max-lg:grid-cols-2 max-sm:grid-cols-1">
                <MetricCard title="Số snapshot điểm" value={formatNumber(scoreSnapshotCount)} context="Bản ghi điểm trong khoảng thời gian đang lọc" help="Số bản ghi score được aggregation đếm; không phải số sự kiện." />
                <MetricCard title="Tài khoản có snapshot" value={formatNumber(latestSnapshotOwners)} tone="sky" context="Ngày gần nhất có dữ liệu" help="Số owner khác nhau có bản ghi score cập nhật ở ngày gần nhất." />
                <MetricCard title="Tổng điểm theo game" value={formatNumber(Object.values(summary.totalScoreByGame ?? {}).reduce((total, value) => total + Number(value), 0))} tone="violet" context="Tổng score snapshot được cộng theo game" help="Tổng trường total trong các score snapshot." />
                <MetricCard title="Tài khoản điểm cao" value={formatNumber(ownerRows.length)} tone="amber" context="Có trong bảng xếp hạng bên dưới" help="Số owner xuất hiện trong bảng tổng hợp score." />
              </div>
            </AdminSection>
          ) : null}

          {/* Charts */}
          {activeTab === "analytics" ? (
            <AdminSection priority="02" title="Xu hướng chính" description="Biểu đồ nằm sau KPI tổng quan để admin đọc hướng thay đổi, không phải bị đẩy vào bảng chi tiết ngay từ đầu.">
              <div className="grid grid-cols-2 gap-5 max-xl:grid-cols-1">
              <ChartFrame title="Owner có snapshot theo ngày" loading={loading && !summary} error={error} empty={!hasDailySnapshotData}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={summary.dailySnapshotOwners} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                      <CartesianGrid stroke="rgba(196,181,253,0.11)" vertical={false} />
                      <XAxis dataKey="date" stroke="#a8a3b3" tick={{ fontSize: 12 }} tickFormatter={(value) => value.slice(5)} interval={4} />
                      <YAxis stroke="#a8a3b3" tick={{ fontSize: 12 }} allowDecimals={false} />
                      <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "#a1a1aa" }} formatter={(value) => [formatNumber(value), "Owner có snapshot"]} />
                      <Line type="monotone" dataKey="count" name="Owner có snapshot" stroke="#8b5cf6" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
                    </LineChart>
                  </ResponsiveContainer>
              </ChartFrame>

              <ChartFrame title="Lượt tăng bộ đếm theo game" loading={loading && !summary} error={error} empty={!hasGameData}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={gameData} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                      <CartesianGrid stroke="rgba(196,181,253,0.11)" vertical={false} />
                      <XAxis dataKey="game" stroke="#a8a3b3" tick={{ fontSize: 12, fontWeight: 800 }} />
                      <YAxis stroke="#a8a3b3" tick={{ fontSize: 12 }} allowDecimals={false} />
                      <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "rgba(124,58,237,0.08)" }} formatter={(value) => [formatNumber(value), "Lượt tăng"]} />
                      <Bar dataKey="count" name="Lượt tăng" fill="#8b5cf6" radius={[6, 6, 2, 2]} />
                    </BarChart>
                  </ResponsiveContainer>
              </ChartFrame>
              </div>
            </AdminSection>
          ) : null}

          {/* Top accounts + moderation signals */}
          {activeTab === "analytics" ? (
            <DetailDisclosure title="Chi tiết phân tích" description="Mở khi cần xem tài khoản hoạt động nổi bật hoặc kiểm tra các trường hợp cần chú ý.">
              <div className="grid grid-cols-2 gap-5 max-lg:grid-cols-1">
              <Card className="overflow-hidden">
                <div className="border-b border-violet-200/10 px-6 py-5"><SectionTitle>Tài khoản có tổng điểm cao</SectionTitle></div>
                <Table data={visibleOwners} columns={ownerColumns} idKey="owner" density="balanced" dividers="rows" hasHover plugins={{ sort: sortPlugin, pagination: paginationPlugin }} emptyState="Chưa có score snapshot trong khoảng lọc." />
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
                      <div className="text-xs text-white/45">Trạng thái: {owner.status === "suspended" ? "tạm khóa" : "đang hoạt động"}</div>
                    </div>
                    <div className="flex flex-wrap justify-end gap-2 max-[760px]:justify-start">
                      <button type="button" className="rounded-lg border border-emerald-400/30 px-3 py-1.5 text-xs font-semibold text-emerald-200" onClick={() => requestOwnerStatus(owner, "active")}>Mở</button>
                      <button type="button" className="rounded-lg border border-rose-400/30 px-3 py-1.5 text-xs font-semibold text-rose-200" onClick={() => requestOwnerStatus(owner, "suspended")}>Khóa</button>
                      <label className="flex items-center gap-2 text-xs text-slate-400">Vai trò
                        <select value={owner.role} onChange={(event) => requestOwnerRole(owner, event.target.value)} className="rounded-lg border border-zinc-700 bg-black/30 px-2 py-1.5 text-xs text-white">
                          {["user", "admin"].map((role) => <option key={role} value={role}>{role}</option>)}
                        </select>
                      </label>
                    </div>
                  </div>
                ))}
                {moderationOwners.length === 0 ? <StateMessage type="empty" title="Chưa có tài khoản" description="Không tải được danh sách tài khoản hoặc chưa có user." compact /> : null}
              </div>
              </Card>
            </AdminSection>
          ) : null}

        </div>
      ) : null}

      {!loading && !error && summary && scoreSnapshotCount === 0 ? <StateMessage type="empty" title="Chưa có dữ liệu snapshot" description="Chưa có score snapshot trong khoảng lọc." className="mt-5" compact /> : null}
      </div>
    </AdminShell>

    <ConfirmDialog
      open={Boolean(confirmAction)}
      title={confirmAction?.type === "migration" ? "Xác nhận migration production" : confirmAction?.type === "backup" ? "Xuất dữ liệu backup nhạy cảm?" : confirmAction?.title || "Xác nhận thay đổi quyền tài khoản"}
      body={confirmAction?.type === "migration" ? "Migration có thể thay đổi schema và ảnh hưởng toàn bộ người dùng. Chỉ tiếp tục khi đã có backup và kế hoạch rollback." : confirmAction?.type === "backup" ? "File backup có thể chứa dữ liệu của nhiều tài khoản. Hãy lưu trữ và chia sẻ theo chính sách bảo mật." : `Bạn sắp cập nhật quyền hoặc trạng thái của ${confirmAction?.owner?.username || "tài khoản này"}.`}
      confirmLabel={confirmAction?.type === "migration" ? "Chạy migration" : confirmAction?.type === "backup" ? "Xuất backup" : "Xác nhận thay đổi"}
      cancelLabel="Hủy"
      onCancel={() => setConfirmAction(null)}
      onConfirm={async () => {
        const action = confirmAction;
        setConfirmAction(null);
        if (action?.type === "backup") await exportBackup();
        if (action?.type === "owner-access") await updateOwnerAccess(action.owner, action.patch);
      }}
    />
    </>
  );
}
