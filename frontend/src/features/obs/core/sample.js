export const rosters = {
  ww: { pairs: [["shorekeeper", "stellar-symphony"], ["camellya", "red-spring"]],
    standard: ["calcharo", "verina", "encore", "jianxin", "lingyang"] },
  zzz: { pairs: [["miyabi", "hailstorm-shrine"], ["ellen", "deep-sea-visitor"]],
    standard: ["von-lycaon", "grace", "koleda", "soldier-11", "rina"] },
  hsr: { pairs: [["acheron", "along-the-passing-shore"], ["aventurine", "inherently-unjust-destiny"]],
    standard: ["himeko", "welt", "bronya", "gepard", "clara"] },
  gi: { pairs: [["furina", "splendor-of-tranquil-waters"], ["arlecchino", "crimson-moons-semblance"]],
    standard: ["diluc", "jean", "mona", "keqing", "qiqi"] },
};

export const samples = Object.fromEntries(Object.entries(rosters).map(([game, { pairs }]) => [
  game, pairs.map(([slug, id]) => ({ slug, gear: { id, slug: id } })),
]));

// Snapshot links never address an account or initiate a subscription.
export function samplePath(game, counts) {
  return `/obs/${game}?demo=1&score=${counts.join(",")}`;
}

export function readSample(search) {
  const params = new URLSearchParams(search);
  if (params.has("owner") || params.get("demo") !== "1") return null;
  const score = params.get("score") || "";
  return /^\d{1,6},\d{1,6},\d{1,6}$/.test(score) ? score.split(",").map(Number) : [0, 0, 0];
}
