import { translate } from "../../shared/i18n/language.js";
import LanguageSwitch from "../../shared/i18n/LanguageSwitch.jsx";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Avatar } from "@astryxdesign/core/Avatar";
import { useAuth } from "@/features/auth/authContext.js";
import { useGame } from "@/shared/lib/games/GameContext.jsx";
import { getGameAccentStyle, getGameUiMeta } from "@/shared/lib/games/ui.js";

export default function PageLayout({
  title,
  subtitle,
  backTo = null,
  backLabel = translate("Quay lại"),
  actions = null,
  headerSearch = null,
  isHome = false,
  publicPage = false,
  gameId: pageGameId = null,
  children,
}) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { gameId: contextGameId, appearance: contextAppearance, getAppearance } = useGame();
  const gameId = pageGameId || contextGameId;
  const appearance = pageGameId ? getAppearance(gameId) : contextAppearance;
  const gameMeta = getGameUiMeta(gameId);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const headerRef = useRef(null);
  const showContext = !isHome;
  const pageTitle = title ?? (isHome ? translate("Bảng đếm") : "");
  const pageSubtitle = subtitle ?? (isHome ? translate("Bộ đếm theo game và tài khoản đang dùng") : "");
  const contextLabel = backLabel.replace(/^[←‹]\s*/, "");

  useEffect(() => {
    const header = headerRef.current;
    const closeOutside = (event) => {
      const tools = header.querySelector("details[open]");
      if (tools && !tools.contains(event.target)) tools.open = false;
      if (!event.target.closest(".cc-topbar__user, .cc-topbar__user-menu")) setUserMenuOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key !== "Escape") return;
      const tools = header.querySelector("details[open]");
      if (tools) {
        tools.open = false;
        tools.querySelector("summary")?.focus();
      }
      if (actionsOpen) header.querySelector(".cc-topbar__menu-button")?.focus();
      if (userMenuOpen) header.querySelector(".cc-topbar__user")?.focus();
      setActionsOpen(false);
      setUserMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", closeOutside);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", closeOutside);
    };
  }, [actionsOpen, userMenuOpen]);

  return (
    <div className={`app-canvas min-h-screen text-white${isHome ? " cc-home-shell" : ""}`} data-game={gameId} style={getGameAccentStyle(gameId, appearance.mode)}>
      <header ref={headerRef} className="cc-topbar sticky top-0 z-40 text-white">
        <div className="cc-topbar__inner mx-auto w-full max-w-[1500px]">
          <div className="cc-topbar__brand-group">
            <Link to={publicPage ? "/showcase" : "/"} className="cc-topbar__brand" aria-label={translate("Về trang chủ bảng đếm")}>
              <span className="cc-topbar__logo"><img src={gameMeta.logo || "/logo.png"} alt="" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = "/logo.png"; }} /></span>
              <span className="cc-topbar__brand-copy">
                <span className="cc-topbar__title">{isHome ? <><span className="cc-home-play" aria-hidden="true">▶</span> {translate("Bảng đếm nhân vật Livestream")}</> : pageTitle || translate("Bộ đếm")}</span>
                {!isHome && pageSubtitle ? <span className="cc-topbar__subtitle">{pageSubtitle}</span> : null}
              </span>
            </Link>
            {showContext && !publicPage ? (
              <div className="cc-topbar__context">
                <Link to={backTo || "/"} className="cc-topbar__context-link">{backTo ? `← ${contextLabel}` : translate("Trang chủ")}</Link>
                <span aria-hidden="true">/</span>
                <span>{backTo ? pageTitle : contextLabel}</span>
              </div>
            ) : null}
          </div>

          {headerSearch ? <div className="cc-topbar__search">{headerSearch}</div> : null}

          {actions ? (
            <>
              <nav className="cc-topbar__actions scrollbar-hidden" aria-label={translate("Hành động trang")}>{actions}</nav>
              <button type="button" className="cc-topbar__menu-button" aria-expanded={actionsOpen} aria-controls="cc-topbar-action-menu" onClick={() => setActionsOpen((value) => !value)}>Menu</button>
            </>
          ) : null}

          {publicPage ? (
            <div className="cc-topbar__utility cc-topbar__utility--public">
              <Link to="/login" className="cc-button-minimal rounded-xl px-3 py-2 text-sm">{translate("Đăng nhập")}</Link>
            </div>
          ) : (
            <div className="cc-topbar__utility">
              <LanguageSwitch />
              <button type="button" onClick={() => setUserMenuOpen((value) => !value)} className="cc-topbar__user" aria-expanded={userMenuOpen} aria-controls="cc-topbar-user-menu" aria-label={translate("Mở menu tài khoản {}", user?.username ?? translate("khách"))}>
                <Avatar name={user?.username ?? translate("Khách")} size={/** @type {import("@astryxdesign/core/Avatar").AvatarSize} */ (28)} />
                <span className="cc-topbar__user-copy">
                  {isHome ? <span className="cc-topbar__user-label">{translate("Tài khoản")}</span> : null}
                  <span className="cc-topbar__user-name">{user?.username ?? translate("Khách")}</span>
                </span>
                <svg viewBox="0 0 24 24" className="cc-topbar__user-chevron" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
              </button>
              {userMenuOpen ? (
                <div id="cc-topbar-user-menu" className="cc-topbar__user-menu">
                  <Link to="/account">{translate("Tài khoản")}</Link>
                  <button type="button" onClick={async () => { try { await logout(); } finally { navigate("/login", { replace: true }); } }}>{translate("Đăng xuất")}</button>
                </div>
              ) : null}
            </div>
          )}
        </div>

        {actions && actionsOpen ? (
          <>
            <button type="button" className="cc-topbar__action-scrim" aria-label={translate("Đóng menu trang")} onClick={() => setActionsOpen(false)} />
            <nav id="cc-topbar-action-menu" className="cc-topbar__action-drawer" aria-label={translate("Menu trang")}>{actions}</nav>
          </>
        ) : null}
      </header>

      <main className="mx-auto w-full max-w-[1500px] px-7 py-7 max-md:px-4 max-md:py-5">{children}</main>
    </div>
  );
}
