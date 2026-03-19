import { Link } from "react-router-dom";

export default function PageLayout({
  title,
  subtitle,
  backTo = "/",
  backLabel = "← Back",
  actions = null,
  children,
}) {
  return (
    <div className="min-h-screen bg-[#0f0f10] text-white/90">
      <header className="border-b border-zinc-800 bg-zinc-900/60 backdrop-blur">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-4 max-sm:flex-wrap max-sm:px-4">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              to={backTo}
              className="rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2 text-sm font-extrabold text-white/90 hover:border-sky-400/50 hover:bg-zinc-700"
            >
              {backLabel}
            </Link>
            <div className="min-w-0">
              <div className="truncate text-[16px] font-extrabold tracking-wide">{title}</div>
              {subtitle ? (
                <div className="truncate text-[11px] font-black uppercase tracking-[0.12em] text-white/45">
                  {subtitle}
                </div>
              ) : null}
            </div>
          </div>
          {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl px-4 py-5 max-sm:px-4">{children}</main>
    </div>
  );
}

