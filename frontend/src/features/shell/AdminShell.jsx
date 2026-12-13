import { translate } from "../../shared/i18n/language.js";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { Avatar } from "@astryxdesign/core/Avatar";
import { useAuth } from "@/features/auth/AuthProvider.jsx";
import GameSwitcher from "@/shared/components/GameSwitcher.jsx";
import { PRIVATE_CAPABILITIES } from "@/shared/lib/privateAccess.js";
import { getGameAccentStyle, getGameUiMeta } from "@/shared/lib/games/ui.js";
import { useGame } from "@/shared/lib/games/GameContext.jsx";
import { readSessionState } from "@/shared/lib/sessionState.js";
import "./AdminShell.css";

export default function AdminShell({ title, subtitle, gameId, routeBase, routeSuffix = "", actions = undefined, requestNavigation = undefined, children }) {
  const { user, logout, hasPrivateCapability } = useAuth();
  const { gameId: contextGameId, getAppearance } = useGame();
  const location = useLocation();
  const selectedGame = gameId || contextGameId;
  const appearance = getAppearance(selectedGame);
  const gameMeta = getGameUiMeta(selectedGame);
  const currentPath = `${location.pathname}${location.search}`;
  const rememberedTarget = (path) => readSessionState(`cc-admin-route:${path}`, path);
  const scrollKey = `cc-admin-scroll:${selectedGame}:${location.pathname}${location.search}`;

  useEffect(() => {
    try { sessionStorage.setItem(`cc-admin-route:${location.pathname}`, currentPath); } catch { /* Storage may be unavailable. */ }
  }, [currentPath, location.pathname]);

  useEffect(() => {
    let timer;
    const savedY = readSessionState(scrollKey, null);
    if (Number.isFinite(savedY) && savedY > 0) {
      let attempts = 0;
      const restore = () => {
        const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        window.scrollTo(0, Math.min(savedY, maxY));
        if (maxY < savedY && attempts++ < 40) timer = window.setTimeout(restore, 100);
      };
      timer = window.setTimeout(restore, 80);
    } else if (window.scrollY > 0) {
      window.scrollTo(0, 0);
    }
    const save = () => {
      try { sessionStorage.setItem(scrollKey, JSON.stringify(window.scrollY)); } catch { /* Storage may be unavailable. */ }
    };
    window.addEventListener("scroll", save, { passive: true });
    window.addEventListener("pagehide", save);
    return () => {
      window.clearTimeout(timer);
      save();
      window.removeEventListener("scroll", save);
      window.removeEventListener("pagehide", save);
    };
  }, [scrollKey]);

  const navItems = [
    hasPrivateCapability(PRIVATE_CAPABILITIES.ANALYTICS) && { to: "/admin/analytics?section=analytics", section: "analytics", label: translate("Phân tích"), icon: "◫" },
    hasPrivateCapability(PRIVATE_CAPABILITIES.OPERATIONS) && { to: "/admin/analytics?section=operations", section: "operations", label: translate("Vận hành & Backup"), icon: "⌁" },
    hasPrivateCapability(PRIVATE_CAPABILITIES.CONTROL) && { to: "/admin/analytics?section=accounts", section: "accounts", label: translate("Tài khoản"), icon: "♙" },
    hasPrivateCapability(PRIVATE_CAPABILITIES.SETTINGS) && { to: rememberedTarget(`/admin/${selectedGame}/settings?section=display`), label: translate("Thiết lập"), icon: "⚙" },
    hasPrivateCapability(PRIVATE_CAPABILITIES.CATALOG) && { to: rememberedTarget(`/admin/${selectedGame}/characters`), label: translate("Quản lý nhân vật"), icon: "▦" },
    hasPrivateCapability(PRIVATE_CAPABILITIES.CATALOG) && { to: rememberedTarget(`/admin/${selectedGame}/roster`), label: translate("Roster & Hình ảnh"), icon: "▧" },
  ].filter(Boolean);

  return (
    <div className="cc-admin-shell app-canvas min-h-screen text-white" style={getGameAccentStyle(selectedGame, appearance.mode)}>
      <header className="cc-admin-header">
        <Link to="/" className="cc-admin-header__brand" aria-label={translate("Về trang chủ")}>
          <span className="cc-admin-header__logo"><img src={gameMeta.logo || "/logo.png"} alt="" /></span>
          <span><strong>ADMIN</strong><small>GACHA COUNTER</small></span>
        </Link>
        <div className="cc-admin-header__game"><span>GAME</span><GameSwitcher value={selectedGame} routeBase={routeBase} routeSuffix={routeSuffix} requestNavigation={requestNavigation} compact /></div>
        <div className="cc-admin-header__page"><h1>{title}</h1>{subtitle ? <p>{subtitle}</p> : null}</div>
        <div className="cc-admin-header__actions">{actions}</div>
        <div className="cc-admin-header__account"><Avatar name={user?.username || "Admin"} size={/** @type {import("@astryxdesign/core/Avatar").AvatarSize} */ (30)} /><span>{user?.username}</span><button type="button" onClick={logout}>{translate("Đăng xuất")}</button></div>
      </header>
      <div className="cc-admin-layout">
        <aside className="cc-admin-sidebar" aria-label={translate("Điều hướng quản trị")}>
          <p className="cc-admin-sidebar__label">WORKSPACE</p>
          <nav>{navItems.map((item) => <NavLink key={item.to} to={item.to} end={item.label !== translate("Quản lý nhân vật")} className={({ isActive }) => {
            const querySection = new URLSearchParams(location.search).get("section");
            const sectionMatches = !item.section || (querySection ? querySection === item.section : readSessionState("cc-admin-analytics-tab", "analytics") === item.section);
          return `cc-admin-sidebar__link${(isActive && sectionMatches) || (item.label === translate("Thiết lập") && location.pathname.endsWith("/settings")) ? " is-active" : ""}`;
          }}><span aria-hidden="true">{item.icon}</span>{item.label}</NavLink>)}</nav>
          <div className="cc-admin-sidebar__footer"><Link to="/" className="cc-admin-sidebar__home">{translate("← Về Dashboard")}</Link><span>{translate("Đang quản trị")}</span></div>
        </aside>
        <main className="cc-admin-content"><div className="cc-admin-content__inner">{children}</div></main>
      </div>
    </div>
  );
}
