import { Link } from "react-router-dom";
import { Avatar } from "@astryxdesign/core/Avatar";
import { useAuth } from "../lib/useAuth.js";
import { useGame } from "../lib/gameContext.jsx";
import { getGameAccentStyle } from "../lib/gameUi.js";

export default function PageLayout({
  title,
  subtitle,
  backTo = "/",
  backLabel = "← Quay lại",
  actions = null,
  isHome = false,
  children,
}) {
  const { user, logout } = useAuth();
  const { gameId } = useGame();
  const showContext = !isHome;

  return (
    <div className="app-canvas min-h-screen text-white" style={getGameAccentStyle(gameId)}>
      <header className="sticky top-0 z-40 border-b border-white/[0.05] bg-[#08090d]/[0.76] text-white backdrop-blur-xl">
        <div className="mx-auto flex h-[var(--cc-header-height)] w-full max-w-[1500px] items-center gap-3 px-7 max-md:h-auto max-md:flex-wrap max-md:gap-2 max-md:px-4 max-md:py-2">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <Link
              to="/"
              className="group flex shrink-0 items-center gap-2 rounded-full px-1.5 py-1 text-xs font-black leading-none tracking-[-0.03em] text-white/90 transition hover:bg-white/[0.05] hover:text-white"
              aria-label="Về trang chủ Counter"
            >
              <img src="/logo.png" alt="" className="h-5 w-5 rounded-full object-cover transition group-hover:scale-105" />
              <span>Counter</span>
            </Link>

            {showContext ? (
              <>
                <Link
                  to={backTo}
                  className="cc-button-minimal shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold leading-none text-zinc-300 hover:text-white"
                >
                  {backLabel}
                </Link>

                <div className="min-w-0 max-sm:hidden">
                  <div className="truncate text-sm font-extrabold leading-tight tracking-[-0.02em] text-white">
                    {title}
                  </div>
                  {subtitle ? (
                    <div className="mt-0.5 truncate text-[10px] font-bold uppercase leading-tight tracking-[0.14em] text-zinc-500">
                      {subtitle}
                    </div>
                  ) : null}
                </div>
              </>
            ) : null}
          </div>

          {actions ? (
            <nav className="scrollbar-hidden flex items-center justify-center gap-2 max-md:order-3 max-md:w-full max-md:justify-start max-md:overflow-x-auto">
              {actions}
            </nav>
          ) : null}

          <div className="ml-auto flex items-center gap-1.5 pl-2 max-md:ml-0 max-md:pl-0">
            <button
              type="button"
              className="cc-button-minimal flex h-8 w-8 items-center justify-center rounded-full text-zinc-500 hover:text-white"
              onClick={() => window.dispatchEvent(new CustomEvent("cc:open-obs-help"))}
              title="Mở lại hướng dẫn Overlay OBS"
              aria-label="Hướng dẫn OBS"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <path d="M12 17v-6" strokeLinecap="round" />
                <circle cx="12" cy="7.5" r="0.5" fill="currentColor" stroke="none" />
              </svg>
            </button>

            <button
              type="button"
              onClick={logout}
              className="flex items-center gap-2 rounded-full p-0.5 pr-2 transition hover:bg-white/[0.05]"
              title="Đăng xuất"
              aria-label={`Đăng xuất khỏi tài khoản ${user?.username ?? "khách"}`}
            >
              <Avatar name={user?.username ?? "Khách"} size={28} />

              <span className="max-w-[132px] truncate text-xs font-semibold text-zinc-300 max-sm:hidden">
                {user?.username ?? "Khách"}
              </span>

              <svg
                viewBox="0 0 24 24"
                className="h-3.5 w-3.5 text-zinc-500 max-sm:hidden"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1500px] px-7 py-7 max-md:px-4 max-md:py-5">
        {children}
      </main>
    </div>
  );
}
