import { translate } from "../../shared/i18n/language.js";
import { useEffect, useState } from "react";
import { request } from "../../shared/management/api.js";
import Accounts from "./Accounts.jsx";


function canViewSection(user, value) {
  return value === "analytics" ? Boolean(user.privateCapabilities?.analytics)
    : value === "operations" ? Boolean(user.privateCapabilities?.operations)
      : value === "accounts" ? Boolean(user.privateCapabilities?.control) : false;
}

export default function Management({ auth, onClose, onRouteChange }) {
  const fallbackSection = auth.user.privateCapabilities?.analytics ? "analytics" : auth.user.privateCapabilities?.operations ? "operations" : "accounts";
  const [section, setSection] = useState(() => {
    const requested = window.location.pathname === "/admin/accounts" ? "accounts" : new URLSearchParams(window.location.search).get("section");
    return canViewSection(auth.user, requested) ? requested : fallbackSection;
  });
  const [filters, setFilters] = useState({ game: "", owner: "", startDate: "", endDate: "" });
  const [applied, setApplied] = useState(filters);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams(Object.entries(applied).filter(([, value]) => value));
    const path = section === "analytics" ? `/api/admin/analytics/summary?${query}` : section === "accounts" ? "/api/admin/users" : "/api/admin/ops/health";
    request(path, { token: auth.token, signal: controller.signal }).then((result) => { if (!controller.signal.aborted) setData(result); }).catch((failure) => { if (!controller.signal.aborted) setError(failure.status === 403 ? translate("Tài khoản không có quyền truy cập khu vực này.") : translate("Không tải được dữ liệu. Kiểm tra bộ lọc hoặc thử lại.")); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [auth.token, section, applied, refresh]);
  useEffect(() => {
    function syncFromHistory() {
      const requested = window.location.pathname === "/admin/accounts" ? "accounts" : new URLSearchParams(window.location.search).get("section");
      const nextSection = canViewSection(auth.user, requested) ? requested : fallbackSection;
      setData(null);
      setError("");
      setLoading(true);
      setSection(nextSection);
    }
    window.addEventListener("popstate", syncFromHistory);
    return () => window.removeEventListener("popstate", syncFromHistory);
  }, [auth.user, fallbackSection]);
  function selectSection(next) { if (section === next) return; setLoading(true); setError(""); setData(null); setSection(next); onRouteChange?.(next); }
  function submit(event) { event.preventDefault(); setLoading(true); setError(""); setData(null); setApplied({ ...filters }); }
  function retry() { setLoading(true); setError(""); setData(null); setRefresh((value) => value + 1); }
  function exportCsv() {
    if (!data || section !== "analytics") return;
    const cell = (value) => { const text = String(value ?? ""); return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text; };
    const rows = [["section", "dimension", "value"], ["score_snapshots", "count", data.scoreSnapshotCount]];
    for (const item of data.dailySnapshotOwners || []) rows.push(["daily_snapshot_owners", item.date, item.count]);
    for (const [game, count] of Object.entries(data.totalScoreByGame || {})) rows.push(["score_total_by_game", game, count]);
    for (const item of data.highestScoreAccounts || []) rows.push(["highest_score_accounts", item.owner, item.scoreTotal]);
    const blob = new Blob([`\uFEFF${rows.map((row) => row.map(cell).join(",")).join("\n")}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = `analytics-summary-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link); link.click(); link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <div className="admin-layout"><aside className="admin-sidebar"><div className="admin-brand">Character <strong>Counter</strong></div><nav><span aria-current="page">{translate("Quản trị")}</span></nav></aside><div className="admin-workspace"><header className="admin-top"><span>{translate("Quản trị")}</span><span>{auth.user.username}</span></header><main className="admin-main"><button className="admin-link" onClick={onClose}>← Dashboard</button><div className="admin-page-title"><div><h1>{translate("Quản trị")}</h1><p>{translate("Thống kê dữ liệu và tình trạng vận hành.")}</p></div>{section === "analytics" && data && <button className="admin-secondary" disabled={loading} onClick={exportCsv}>{translate("Xuất CSV")}</button>}</div><div className="admin-toolbar" role="group" aria-label={translate("Khu vực quản trị")}>{auth.user.privateCapabilities?.analytics && <button className="admin-secondary" aria-pressed={section === "analytics"} onClick={() => selectSection("analytics")}>{translate("Phân tích")}</button>}{auth.user.privateCapabilities?.operations && <button className="admin-secondary" aria-pressed={section === "operations"} onClick={() => selectSection("operations")}>{translate("Vận hành")}</button>}{auth.user.privateCapabilities?.control && <button className="admin-secondary" aria-pressed={section === "accounts"} onClick={() => selectSection("accounts")}>{translate("Tài khoản")}</button>}</div>{section === "analytics" && <form className="admin-toolbar" onSubmit={submit}><label>Game <select value={filters.game} onChange={(e) => setFilters({ ...filters, game: e.target.value })}><option value="">{translate("Tất cả")}</option>{["gi", "hsr", "zzz", "ww"].map((game) => <option key={game} value={game}>{game.toUpperCase()}</option>)}</select></label><label>{translate("Tài khoản")} <input value={filters.owner} onChange={(e) => setFilters({ ...filters, owner: e.target.value })} /></label><label>{translate("Từ ngày")} <input type="date" value={filters.startDate} onChange={(e) => setFilters({ ...filters, startDate: e.target.value })} /></label><label>{translate("Đến ngày")} <input type="date" value={filters.endDate} onChange={(e) => setFilters({ ...filters, endDate: e.target.value })} /></label><button className="primary">{translate("Áp dụng")}</button></form>}{loading ? <p role="status">{translate("Đang tải dữ liệu…")}</p> : error ? <div className="notice" role="alert">{error} <button onClick={retry}>{translate("Thử lại")}</button></div> : data && section === "analytics" ? <><div className="management-summary"><span>{translate("Snapshot bộ đếm")}<strong>{data.scoreSnapshotCount}</strong></span>{Object.entries(data.totalScoreByGame).map(([game, value]) => <span key={game}>{translate("Tổng điểm ·")} {game.toUpperCase()}<strong>{value}</strong></span>)}</div><p className="management-note">{translate("Tổng điểm cộng các bộ đếm trong snapshot; đây không phải số lượt quay duy nhất.")}</p><section className="management-section"><h2>{translate("Tài khoản theo tổng điểm")}</h2>{data.highestScoreAccounts.length ? <table><thead><tr><th>{translate("Tài khoản")}</th><th>{translate("Tổng điểm")}</th></tr></thead><tbody>{data.highestScoreAccounts.map((row) => <tr key={row.owner}><td>{row.owner}</td><td>{row.scoreTotal}</td></tr>)}</tbody></table> : <p>{translate("Chưa có dữ liệu phù hợp.")}</p>}</section><section className="management-section"><h2>{translate("Snapshot theo ngày cập nhật")}</h2>{data.dailySnapshotOwners.length ? <table><thead><tr><th>{translate("Ngày")}</th><th>{translate("Tài khoản")}</th></tr></thead><tbody>{data.dailySnapshotOwners.map((row) => <tr key={row.date}><td>{row.date || translate("Không rõ")}</td><td>{row.count}</td></tr>)}</tbody></table> : <p>{translate("Chưa có dữ liệu phù hợp.")}</p>}</section></> : data && section === "accounts" ? <Accounts auth={auth} data={data} onChanged={retry} /> : data ? <><section className="management-section"><h2>{translate("Kết nối cơ sở dữ liệu")}</h2><p>{data.connected ? translate("Đang kết nối") : translate("Không kết nối")} · {data.db} · {data.latencyMs} ms</p><table><thead><tr><th>Collection</th><th>{translate("Số bản ghi")}</th></tr></thead><tbody>{Object.entries(data.collections).map(([name, count]) => <tr key={name}><td>{name}</td><td>{count}</td></tr>)}</tbody></table><button className="admin-secondary" onClick={retry}>{translate("Kiểm tra lại")}</button></section></> : null}</main></div></div>;
}
