import { Link } from "react-router-dom";
import { useAuth } from "../lib/useAuth.js";

export default function PageLayout({
  title,
  subtitle,
  backTo = "/",
  backLabel = "← Back",
  actions = null,
  children,
}) {
  const { user, logout } = useAuth();
  const showContext = !(backTo === "/" && backLabel === "Home" && title === "Character Counter");

  return (
    <div className="min-h-screen bg-black text-white">
      <header className="border-b border-zinc-800 bg-black text-white shadow-[0_1px_0_rgba(255,255,255,0.04)]">
        <div className="mx-auto flex h-[74px] w-full max-w-7xl items-center gap-8 px-4 max-[760px]:h-auto max-[760px]:flex-wrap max-[760px]:gap-3 max-[760px]:py-3">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <Link
              to="/"
              className="shrink-0 text-[24px] font-black tracking-[-0.03em] text-white"
            >
              counter<span className="align-top text-[10px] text-zinc-500">®</span>
            </Link>

            {showContext ? (
              <>
                <Link
                  to={backTo}
                  className="rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-extrabold text-zinc-200 transition hover:border-zinc-500 hover:bg-zinc-800 hover:text-white"
                >
                  {backLabel}
                </Link>

                <div className="min-w-0 max-[560px]:hidden">
                  <div className="truncate text-[14px] font-extrabold tracking-[-0.01em] text-white">
                    {title}
                  </div>
                  {subtitle ? (
                    <div className="truncate text-[10px] font-black uppercase tracking-[0.14em] text-zinc-500">
                      {subtitle}
                    </div>
                  ) : null}
                </div>
              </>
            ) : null}
          </div>

          {actions ? (
            <nav className="flex items-center justify-center gap-7 max-[760px]:order-3 max-[760px]:w-full max-[760px]:justify-start max-[760px]:overflow-x-auto">
              {actions}
            </nav>
          ) : null}

          <div className="ml-auto flex items-center gap-4 border-l border-zinc-800 pl-5 max-[760px]:ml-0 max-[760px]:border-l-0 max-[760px]:pl-0">
            <button
              type="button"
              className="relative grid h-10 w-10 place-items-center rounded-full text-zinc-400 transition hover:bg-zinc-900 hover:text-white"
              aria-label="Notifications"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 7h18s-3 0-3-7" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>

              <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-red-500 ring-2 ring-black" />
            </button>

            <button
              type="button"
              onClick={logout}
              className="flex items-center gap-3 rounded-full px-1.5 py-1 transition hover:bg-zinc-900"
              title="Logout"
            >
              <span className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-sky-400 to-violet-600 text-sm font-black text-white">
                {(user?.username ?? "U").slice(0, 1).toUpperCase()}
              </span>

              <span className="max-w-[140px] truncate text-sm font-extrabold text-white max-[520px]:hidden">
                {user?.username ?? "Guest"}
              </span>

              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4 text-zinc-500 max-[520px]:hidden"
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

      <main className="mx-auto w-full max-w-7xl px-4 py-5 max-sm:px-4">
        {children}
      </main>
    </div>
  );
}