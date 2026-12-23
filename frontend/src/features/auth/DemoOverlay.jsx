import { useEffect, useState } from "react";
import { fetchCharacterCatalog } from "../../shared/api/catalogApi.js";
import CompactOverlay from "../obs/layouts/CompactOverlay.jsx";
import "../obs/styles/ObsScreen.css";

// The demo chooses the lineup. The public catalog owns the storage URLs.
function roster(game, catalog) {
  const { pairs, standard } = rosters[game];
  const characters = new Map([...(catalog.limited ?? []), ...(catalog.standard ?? [])]
    .map(item => [item.slug, item]));
  const weapons = new Map((catalog.weapons ?? []).map(item => [item.slug, item]));
  const portrait = slug => ({ slug, catalogOnly: true, image: characters.get(slug)?.image });
  return {
    limited: pairs.map(([slug, fallback]) => {
      const equipped = characters.get(slug)?.equipment;
      const id = equipped?.slug || fallback;
      const image = equipped?.image || weapons.get(id)?.image;
      return { ...portrait(slug), gear: { id, slug: id, image, catalogOnly: true } };
    }),
    standard: standard.map(portrait),
  };
}

const rosters = {
  ww: { pairs: [["shorekeeper", "stellar-symphony"], ["camellya", "red-spring"]],
    standard: ["calcharo", "verina", "encore", "jianxin", "lingyang"] },
  zzz: { pairs: [["miyabi", "hailstorm-shrine"], ["ellen", "deep-sea-visitor"]],
    standard: ["von-lycaon", "grace", "koleda", "soldier-11", "rina"] },
  hsr: { pairs: [["acheron", "along-the-passing-shore"], ["aventurine", "inherently-unjust-destiny"]],
    standard: ["himeko", "welt", "bronya", "gepard", "clara"] },
  gi: { pairs: [["furina", "splendor-of-tranquil-waters"], ["arlecchino", "crimson-moons-semblance"]],
    standard: ["diluc", "jean", "mona", "keqing", "qiqi"] },
};

// Original illustrations for the public preview. No catalog or game artwork.
const sample = {
  standard: [],
  limited: [0, 2].map(index => ({
    slug: "sample-" + index, image: "/demo/" + index + ".webp", catalogOnly: true,
    gear: { id: "gear-" + index, image: "/demo/" + (index + 1) + ".webp", catalogOnly: true },
  })),
};

export default function DemoOverlay({ game, win, lose, paused, bundled = false }) {
  const [lineups, setLineups] = useState({});
  const lineup = bundled ? sample : lineups[game];
  useEffect(() => {
    if (lineup) return;
    let active = true;
    fetchCharacterCatalog(game).then(payload => roster(game, payload))
      .catch(() => roster(game, {}))
      .then(result => {
        if (active) setLineups(current => ({ ...current, [game]: result }));
      });
    return () => { active = false; };
  }, [game, lineup]);
  if (!lineup) return <div className="cc-auth-skeleton" aria-busy="true"/>;
  const { limited, standard } = lineup;
  const scores = { win, lose };
  limited.forEach(({ slug, gear }, index) => {
    scores[slug] = Math.floor((win + 1 - index) / 2);
    scores["eq:" + gear.id] = 2 - index;
  });
  standard.forEach(({ slug }, index) => {
    scores[slug] = Math.floor((lose + standard.length - 1 - index) / standard.length);
  });
  const rate = Math.round(100 * win / (win + lose));
  return <CompactOverlay key={game} game={game} limited={limited} standard={standard}
    resolveEquipment={item => item.gear} scores={scores} rate={rate} rateEffect={rate > 70}
    options={{ columnar: bundled, limitedOnly: bundled, stats: true, engines: true, light: false }}
    status="LIVE" connection={paused ? "paused" : "live"}
    description={`${game.toUpperCase()} · WIN ${win} · LOSS ${lose} · RATE ${rate}%`}/>;
}
