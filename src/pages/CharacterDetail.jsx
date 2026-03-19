import { Link, useParams } from "react-router-dom";
import { useScores } from "../lib/hooks.js";
import { AVAILABLE_CHARACTERS, getDefaultWEngineForCharacter } from "../lib/constants.js";
import { applyScoreDelta } from "../lib/scoreUtils.js";
import PageLayout from "../components/PageLayout.jsx";
import Card from "../components/Card.jsx";
import SectionTitle from "../components/SectionTitle.jsx";
import Counter from "../components/Counter.jsx";

export default function CharacterDetail() {
  const { name } = useParams();
  const decodedName = name ? decodeURIComponent(name) : "";
  const character = AVAILABLE_CHARACTERS.find((c) => c.name === decodedName);

  const [scores, setScores] = useScores();
  const wEngine = getDefaultWEngineForCharacter(decodedName);
  const score = scores[decodedName] ?? 0;

  const updateScore = (delta) => {
    setScores((prev) => applyScoreDelta(prev, decodedName, delta));
  };

  if (!character) {
    return (
      <PageLayout title="Character" subtitle="Not found">
        <div className="max-w-2xl">
          <Card className="p-6">
            <SectionTitle>Không tìm thấy nhân vật</SectionTitle>
            <Link
              to="/"
              className="inline-flex items-center justify-center rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2 text-sm font-extrabold text-white/90 hover:border-sky-400/50 hover:bg-zinc-700"
            >
              ← Trang chủ
            </Link>
          </Card>
        </div>
      </PageLayout>
    );
  }

  return (
    <PageLayout title={character.name} subtitle="Character detail" backTo="/" backLabel="← Home">
      <div className="mx-auto w-full max-w-2xl">
        <Card className="p-6">
          <div className="flex flex-col items-center gap-3 text-center">
            <img src={character.image} alt="" className="h-28 w-28 rounded-full object-cover" loading="lazy" />
            <div className="text-xl font-extrabold text-white/95">{character.name}</div>
          </div>

          <div className="mt-5 grid gap-4">
            <div>
              <SectionTitle className="mb-2">Count</SectionTitle>
              <div className="mx-auto w-[180px]">
                <Counter value={score} onChange={updateScore} ariaLabel={`Counter ${character.name}`} />
              </div>
            </div>

            {wEngine ? (
              <div className="border-t border-zinc-800 pt-4">
                <SectionTitle className="mb-2">W-Engine</SectionTitle>
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-black/20 p-3">
                  <div className="flex min-w-0 items-center gap-3">
                    {wEngine.image ? (
                      <img
                        src={wEngine.image}
                        alt=""
                        className="h-12 w-12 rounded-xl bg-black/30 object-contain"
                        loading="lazy"
                      />
                    ) : (
                      <span className="h-12 w-12 rounded-xl border border-dashed border-zinc-700 bg-black/20" aria-hidden="true" />
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-sm font-extrabold text-white/90">{wEngine.label}</div>
                      <div className="truncate text-[11px] font-black uppercase tracking-[0.12em] text-white/45">
                        Auto from MongoDB mapping
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </Card>
      </div>
    </PageLayout>
  );
}
