import { useMemo, useState } from "react";
import { useSelectedCharacters } from "../lib/hooks.js";
import { AVAILABLE_CHARACTERS, DEFAULT_SELECTED, getDefaultWEngineForCharacter } from "../lib/constants.js";
import PageLayout from "../components/PageLayout.jsx";
import Card from "../components/Card.jsx";
import SectionTitle from "../components/SectionTitle.jsx";

export default function Setting() {
  const [selected, setSelected] = useSelectedCharacters();
  const [query, setQuery] = useState("");
  const [showOnlySelected, setShowOnlySelected] = useState(false);

  const toggle = (name) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return Array.from(next);
    });
  };

  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return AVAILABLE_CHARACTERS.filter((c) => {
      if (showOnlySelected && !selectedSet.has(c.name)) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q);
    });
  }, [query, selectedSet, showOnlySelected]);

  const standardChars = useMemo(
    () => filtered.filter((c) => DEFAULT_SELECTED.includes(c.name)),
    [filtered],
  );
  const limitedChars = useMemo(
    () => filtered.filter((c) => !DEFAULT_SELECTED.includes(c.name)),
    [filtered],
  );

  const renderGrid = (chars) => (
    <div className="grid grid-cols-4 gap-3 max-[900px]:grid-cols-3 max-[640px]:grid-cols-2 max-[480px]:grid-cols-1">
      {chars.map((c) => {
        const checked = selectedSet.has(c.name);
        const wEngine = getDefaultWEngineForCharacter(c.name);
        return (
          <Card
            key={c.name}
            className={[
              "p-3 transition-colors",
              checked
                ? "border-sky-400/70 ring-2 ring-sky-400/40 ring-offset-2 ring-offset-black/50 shadow-[0_0_0_10px_rgba(56,189,248,0.15)]"
                : "hover:border-zinc-700",
            ].join(" ")}
          >
            <button
              type="button"
              className="flex w-full flex-col items-center gap-2 rounded-xl outline-none"
              onClick={() => toggle(c.name)}
            >
              <img src={c.image} alt="" className="h-16 w-16 rounded-full object-cover" loading="lazy" />
              <span className="line-clamp-2 text-center text-[13px] font-extrabold text-white/90">{c.name}</span>
              <span className={checked ? "text-xs font-black text-sky-300" : "text-xs font-black text-white/40"}>
                {checked ? "Selected" : "Not selected"}
              </span>
            </button>

            <div className="mt-3 w-full border-t border-zinc-800 pt-3">
              <label className="mb-1 block text-[11px] font-black uppercase tracking-[0.12em] text-white/45">W-Engine</label>
              <div className="flex w-full items-center gap-2 rounded-xl border border-zinc-800 bg-black/20 px-3 py-2 text-sm">
                {wEngine?.image ? (
                  <img src={wEngine.image} alt="" className="h-7 w-7 rounded-lg bg-black/30 object-contain" loading="lazy" />
                ) : (
                  <span className="h-7 w-7 rounded-lg border border-dashed border-zinc-700 bg-black/20" aria-hidden="true" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12px] font-bold text-white/90">{wEngine?.label ?? "—"}</span>
                </span>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );

  return (
    <PageLayout
      title="Settings"
      subtitle="Select active characters"
      actions={(
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="whitespace-nowrap rounded-lg bg-violet-600 px-7 py-3 text-sm font-extrabold text-white shadow-[0_10px_24px_rgba(124,58,237,0.22)] transition hover:bg-violet-700"
        >
          Reload
        </button>
      )}
    >
      <div className="sticky top-0 z-10 -mx-4 mb-4 border-b border-zinc-800 bg-[#0f0f10]/85 px-4 py-3 backdrop-blur">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-[220px] flex-1">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search characters..."
              className="w-full rounded-xl border border-zinc-800 bg-black/25 px-3 py-2 text-sm text-white/90 outline-none focus:border-sky-400/60"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowOnlySelected((v) => !v)}
            className={[
              "rounded-xl border px-3 py-2 text-sm font-extrabold",
              showOnlySelected
                ? "border-sky-400/60 bg-sky-500/10 text-sky-200"
                : "border-zinc-800 bg-black/20 text-white/75 hover:bg-white/5",
            ].join(" ")}
            aria-pressed={showOnlySelected}
          >
            Selected only
          </button>
          <div className="ml-auto flex items-center gap-2 text-xs font-black uppercase tracking-[0.12em] text-white/45">
            <span>Selected:</span>
            <span className="font-mono text-white/80">{selected.length}</span>
            <span className="text-white/25">|</span>
            <span>Shown:</span>
            <span className="font-mono text-white/80">{filtered.length}</span>
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <div>
          <SectionTitle className="mb-2">Limited</SectionTitle>
          {limitedChars.length ? (
            renderGrid(limitedChars)
          ) : (
            <div className="rounded-2xl border border-zinc-800 bg-white/[0.02] p-6 text-sm text-white/60">
              No limited characters match the filter.
            </div>
          )}
        </div>

        <div>
          <SectionTitle className="mb-2">Standard</SectionTitle>
          {standardChars.length ? (
            renderGrid(standardChars)
          ) : (
            <div className="rounded-2xl border border-zinc-800 bg-white/[0.02] p-6 text-sm text-white/60">
              No standard characters match the filter.
            </div>
          )}
        </div>
      </div>
    </PageLayout>
  );
}
