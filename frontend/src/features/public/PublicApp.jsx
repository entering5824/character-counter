import { GAMES as registry, GAME_IDS as GAMES } from "../../../../shared/games/ids.js";
import { translate, locale } from "../../shared/i18n/language.js";
import LanguageSwitch from "../../shared/i18n/LanguageSwitch.jsx";
import { useEffect, useState } from "react";
import { request } from "../../shared/management/api.js";
import "./public.css";

const LABELS = Object.fromEntries(GAMES.map(id => [id, registry[id].label]));
const fmt = new Intl.NumberFormat(locale);

function Header() {
  return <header className="public-header"><a className="public-brand" href="/">✦ Character <strong>Counter</strong></a><LanguageSwitch /><a className="public-login" href="/login">{translate("Đăng nhập")}</a></header>;
}

function Showcase() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  useEffect(() => { let active = true; request("/api/public/stats").then((value) => { if (active) setData(value); }).catch(() => { if (active) setError(true); }); return () => { active = false; }; }, []);
  const total = data ? Object.values(data.totalPullsTracked).reduce((sum, value) => sum + Number(value || 0), 0) : 0;
  return <><Header /><main className="public-main"><section className="public-hero"><p className="public-eyebrow">{translate("SỐ LIỆU CÔNG KHAI")}</p><h1>{translate("Theo dõi hành trình mỗi lượt quay")}</h1><p>{translate("Character Counter giúp bạn ghi nhận kết quả và xem thống kê theo game.")}</p><a className="public-primary" href="/login">{translate("Mở bộ đếm")}</a></section>{error && <p className="public-message" role="alert">{translate("Số liệu hiện chưa tải được. Bạn vẫn có thể đăng nhập.")}</p>}{!data && !error && <p className="public-message" role="status">{translate("Đang tải thống kê…")}</p>}{data && <section className="public-stats" aria-label={translate("Thống kê công khai")}><article><span>{translate("Tài khoản")}</span><strong>{fmt.format(data.totalUniqueStreamers)}</strong><small>{translate("được ghi nhận")}</small></article><article className="public-stat-featured"><span>{translate("Lượt đếm")}</span><strong>{fmt.format(total)}+</strong><div className="public-game-totals">{GAMES.map((game) => <div key={game}><b>{game.toUpperCase()}</b><span>{fmt.format(data.totalPullsTracked[game] || 0)}</span></div>)}</div></article><article><span>{translate("Hoạt động")}</span><strong>{fmt.format(data.activeLast7Days)}</strong><small>{translate("tài khoản trong 7 ngày")}</small></article><article><span>{translate("Bắt đầu từ")}</span><strong>{data.since ? new Intl.DateTimeFormat(locale, { month: "short", year: "numeric" }).format(new Date(data.since)) : "—"}</strong><small>{translate("ngày tạo tài khoản đầu tiên")}</small></article></section>}<footer className="public-footer">{translate("Dữ liệu tổng hợp ẩn danh từ các bộ đếm người dùng.")}</footer></main></>;
}

function Profile({ owner, game }) {
  const [data, setData] = useState(null);
  const [status, setStatus] = useState("loading");
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let active = true;
    request(`/api/public/profiles/${encodeURIComponent(owner)}/${encodeURIComponent(game)}`).then((value) => {
      if (!active) return;
      const scores = value?.main?.scores || {};
      const hasValues = Object.entries(scores).some(([key, amount]) => !key.endsWith("History") && Number(amount) > 0);
      setData(value); setStatus(hasValues ? "ready" : "empty");
    }).catch((error) => { if (active) setStatus(error.status === 404 ? "missing" : "error"); });
    return () => { active = false; };
  }, [owner, game]);
  useEffect(() => { document.title = LABELS[game] ? `${owner} · ${LABELS[game]} | Character Counter` : translate("Game không được hỗ trợ | Character Counter"); }, [owner, game]);
  const scores = data?.main?.scores || {};
  const win = Number(scores.win || 0); const lose = Number(scores.lose || 0); const total = win + lose;
  const characterTotal = Object.entries(scores).filter(([key]) => !["win", "lose", "noDoi", "noBa", "blas", "standardHistory", "limitedHistory"].includes(key) && !key.startsWith("eq:") && !key.startsWith("custom:")).reduce((sum, [, value]) => sum + Number(value || 0), 0);
  const values = [[translate("Tổng trận"), total], [translate("Tỷ lệ thắng"), `${total ? Math.round(win / total * 100) : 0}%`], [translate("Lượt thắng"), win], [translate("Lượt thua"), lose], [translate("Lượt nhân vật"), characterTotal], [translate("Nổ đôi"), scores.noDoi || 0], [translate("Nổ ba"), scores.noBa || 0]];
  async function share() { try { await navigator.clipboard.writeText(window.location.href); setCopied(true); } catch { setCopied(false); } }
  return <><Header /><main className="public-main"><a className="public-back" href="/showcase">← Showcase</a><section className="public-profile-hero"><div><p className="public-eyebrow">{LABELS[game] || translate("GAME KHÔNG HỖ TRỢ")}</p><h1>{translate("Hồ sơ")} {owner}</h1><p>{translate("Thành tích công khai trong")} {LABELS[game] || game}.</p></div><button className="public-secondary" onClick={share}>{copied ? translate("Đã sao chép") : translate("Sao chép liên kết")}</button></section>{status === "loading" && <p className="public-message" role="status">{translate("Đang tải hồ sơ…")}</p>}{status === "error" && <p className="public-message" role="alert">{translate("Không thể tải hồ sơ. Thử lại sau.")}</p>}{status === "missing" && <p className="public-message">{translate("Không tìm thấy hồ sơ cho tài khoản và game này.")}</p>}{status === "empty" && <p className="public-message">{translate("Hồ sơ chưa có dữ liệu để hiển thị.")}</p>}{status === "ready" && <section className="public-profile-stats">{values.map(([label, value]) => <article key={label}><span>{label}</span><strong>{typeof value === "number" ? fmt.format(value) : value}</strong><small>{translate("Toàn thời gian")}</small></article>)}</section>}</main></>;
}

export default function PublicApp() {
  const pathname = window.location.pathname;
  if (pathname === "/showcase") return <Showcase />;
  const match = pathname.match(/^\/u\/([^/]+)\/([^/]+)\/?$/);
  const legacy = pathname.match(/^\/u\/([^/]+)\/?$/);
  if (legacy) {
    let game = "zzz";
    try { const stored = localStorage.getItem("selectedGame"); if (GAMES.includes(stored)) game = stored; } catch { /* Use the default game when storage is unavailable. */ }
    let owner = legacy[1]; try { owner = decodeURIComponent(owner); } catch { /* Keep a literal malformed path for the not-found response. */ }
    window.location.replace(`/u/${encodeURIComponent(owner)}/${game}`);
    return <p className="public-message" role="status">{translate("Đang mở hồ sơ…")}</p>;
  }
  if (match) {
    let owner = match[1]; let game = match[2].toLowerCase();
    try { owner = decodeURIComponent(owner); } catch { /* API returns not found for malformed names. */ }
    try { game = decodeURIComponent(game).toLowerCase(); } catch { /* API returns not found for malformed games. */ }
    return <Profile owner={owner} game={game} />;
  }
  return <Showcase />;
}
