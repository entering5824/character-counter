import { publicCopy, games } from "../../../../shared/publicPages.js";
import { GAMES as registry, GAME_IDS as GAMES } from "../../../../shared/games/ids.js";
import { translate, locale, language } from "../../shared/i18n/language.js";
import LanguageSwitch from "../../shared/i18n/LanguageSwitch.jsx";
import { lazy, Suspense, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { profileQuery, publicClient, statsQuery } from "./publicQueries.js";
import "./public.css";

const LABELS = Object.fromEntries(GAMES.map(id => [id, registry[id].label]));
const fmt = new Intl.NumberFormat(locale);

function Header() {
  return <header className="public-header"><a className="public-brand" href={"/"+suffix}>✦ Character <strong>Counter</strong></a><LanguageSwitch /><a className="public-login" href={"/login"+suffix}>{translate("Đăng nhập")}</a></header>;
}

const copy = publicCopy(language);
const suffix = language === "vi" ? "" : "?lang=" + language;

function Links() {
  return <nav className="cc-info-links">
    {Object.entries(copy.pages).map(([path, [title]]) =>
      <a key={path} href={path + suffix}>{path === "/" ? "Character Counter" : title}</a>)}
  </nav>;
}

const LandingPage = lazy(() => import("./LandingPage.jsx"));
function Landing() {
  return <Suspense fallback={null}><LandingPage suffix={suffix}><Links/></LandingPage></Suspense>;
}

function Showcase() {
  const { data, isError: error } = useQuery(statsQuery, publicClient);
  const total = data ? Object.values(data.totalPullsTracked).reduce((sum, value) => sum + Number(value || 0), 0) : 0;
  return <><Header /><main className="public-main"><section className="public-hero"><p className="public-eyebrow">{translate("SỐ LIỆU CÔNG KHAI")}</p><h1>{copy.pages["/showcase"][0]}</h1><p>{copy.pages["/showcase"][1]}</p><p>{games}</p><a className="public-primary" href={"/login"+suffix}>{copy.login}</a></section>{error && <p className="public-message" role="alert">{translate("Số liệu hiện chưa tải được. Bạn vẫn có thể đăng nhập.")}</p>}{!data && !error && <p className="public-message" role="status">{translate("Đang tải thống kê…")}</p>}{data && <section className="public-stats" aria-label={translate("Thống kê công khai")}><article><span>{translate("Tài khoản")}</span><strong>{fmt.format(data.totalUniqueStreamers)}</strong><small>{translate("được ghi nhận")}</small></article><article className="public-stat-featured"><span>{translate("Tổng giá trị bộ đếm")}</span><strong>{fmt.format(total)}</strong><div className="public-game-totals">{GAMES.map((game) => <div key={game}><b>{game.toUpperCase()}</b><span>{fmt.format(data.totalPullsTracked[game] || 0)}</span></div>)}</div></article><article><span>{translate("Đã cập nhật bộ đếm")}</span><strong>{fmt.format(data.activeLast7Days)}</strong><small>{translate("tài khoản trong 7 ngày")}</small></article><article><span>{translate("Bắt đầu từ")}</span><strong>{data.since ? new Intl.DateTimeFormat(locale, { month: "short", year: "numeric" }).format(new Date(data.since)) : "—"}</strong><small>{translate("ngày tạo tài khoản đầu tiên")}</small></article></section>}<footer className="public-footer">{translate("Tổng gồm nhân vật, trang bị, thắng, thua, X2 và X3. Một lượt quay có thể đóng góp vào nhiều bộ đếm.")}</footer><Links/></main></>;
}

function Profile({ owner, game }) {
  const { data, error, isPending } = useQuery(profileQuery(owner, game), publicClient);
  const [copied, setCopied] = useState(false);
  const hasValues = Object.entries(data?.main?.scores || {}).some(([key, amount]) => !key.endsWith("History") && Number(amount) > 0);
  const status = isPending ? "loading" : error ? ("status" in error && error.status === 404 ? "missing" : "error") : hasValues ? "ready" : "empty";
  useEffect(() => { document.title = LABELS[game] ? `${owner} · ${LABELS[game]} | Character Counter` : translate("Game không được hỗ trợ | Character Counter"); }, [owner, game]);
  const scores = data?.main?.scores || {};
  const win = Number(scores.win || 0); const lose = Number(scores.lose || 0); const total = win + lose;
  const characterTotal = Object.entries(scores).filter(([key]) => !["win", "lose", "noDoi", "noBa", "blas", "standardHistory", "limitedHistory"].includes(key) && !key.startsWith("eq:") && !key.startsWith("custom:")).reduce((sum, [, value]) => sum + Number(value || 0), 0);
  const values = [[translate("Tổng kết quả thắng/thua"), total], [translate("Tỷ lệ thắng"), total ? Math.round(win / total * 100) + "%" : "—"], [translate("Lượt thắng"), win], [translate("Lượt thua"), lose], [translate("Lượt nhân vật"), characterTotal], [translate("Nổ đôi"), scores.noDoi || 0], [translate("Nổ ba"), scores.noBa || 0]];
  async function share() { try { await navigator.clipboard.writeText(window.location.href); setCopied(true); } catch { setCopied(false); } }
  return <><Header /><main className="public-main"><a className="public-back" href="/showcase">← Showcase</a><section className="public-profile-hero"><div><p className="public-eyebrow">{LABELS[game] || translate("GAME KHÔNG HỖ TRỢ")}</p><h1>{translate("Hồ sơ")} {owner}</h1><p>{translate("Thành tích công khai trong")} {LABELS[game] || game}.</p></div><button className="public-secondary" onClick={share}>{copied ? translate("Đã sao chép") : translate("Sao chép liên kết")}</button></section>{status === "loading" && <p className="public-message" role="status">{translate("Đang tải hồ sơ…")}</p>}{status === "error" && <p className="public-message" role="alert">{translate("Không thể tải hồ sơ. Thử lại sau.")}</p>}{status === "missing" && <p className="public-message">{translate("Không tìm thấy hồ sơ cho tài khoản và game này.")}</p>}{status === "empty" && <p className="public-message">{translate("Hồ sơ chưa có dữ liệu để hiển thị.")}</p>}{status === "ready" && <section className="public-profile-stats">{values.map(([label, value]) => <article key={label}><span>{label}</span><strong>{typeof value === "number" ? fmt.format(value) : value}</strong><small>{translate("Số liệu hiện tại")}</small></article>)}</section>}</main></>;
}

export default function PublicApp() {
  const pathname = window.location.pathname;
  if (pathname === "/") return <Landing />;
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
