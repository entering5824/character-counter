export const STORAGE_SELECTED = "selectedCharacters";
export const STORAGE_SCORES = "scores";
export const STORAGE_W_ENGINES = "characterWEngines";

export const SPECIAL_ITEMS = [
  { key: "win", label: "WIN" },
  { key: "lose", label: "LOSE" },
  { key: "noDoi", label: "NỔ ĐÔI" },
  { key: "noBa", label: "NỔ BA" },
];

export const ICON_FILES = [
  "Alice.webp", "Anby.webp", "Anton.webp", "Astra.webp", "Banyue.webp",
  "Ben.webp", "Billy.webp", "Burnice.webp", "Caesar.webp", "Corin.webp",
  "Dialyn.webp", "Ellen.webp", "Evelyn.webp", "Grace.webp", "Harumasa.webp",
  "Hugo.webp", "Jane.webp", "Ju Fufu.webp", "Koleda.webp", "Lighter.webp",
  "Lucia.webp", "Lucy.webp", "Lycaon.webp", "Manato.webp", "Miyabi.webp",
  "Nekomata.webp", "Nicole.webp", "Orphie & Magus.webp", "Pan Xinhu.webp",
  "Piper.webp", "Pulchra.webp", "Qingyi.webp", "Rina.webp", "Seed.webp",
  "Seth.webp", "Soldier 0 - Anby.webp", "Soldier 11.webp", "Soukaku.webp",
  "Trigger.webp", "Vivian.webp", "Yanagi.webp", "Ye Shunguang.webp",
  "Yidhari.webp", "Yixuan.webp", "Yuzuha.webp", "Zhao.webp", "Zhu Yuan.webp",
];

export const DEFAULT_SELECTED = ["Grace", "Koleda", "Lycaon", "Nekomata", "Rina", "Soldier 11"];

export function getNameFromFile(filename) {
  const lastDot = filename.lastIndexOf(".");
  return lastDot >= 0 ? filename.slice(0, lastDot) : filename;
}

export const AVAILABLE_CHARACTERS = ICON_FILES.map((file) => {
  const name = getNameFromFile(file);
  return { name, image: `/icon/${encodeURIComponent(file)}` };
});

export function getDefaultScores() {
  const o = { win: 0, lose: 0, noDoi: 0, noBa: 0 };
  DEFAULT_SELECTED.forEach((name) => { o[name] = 0; });
  return o;
}

/** File W-Engine trong public/w-engine/ — tên = tên file (bỏ đuôi), có ảnh */
export const W_ENGINE_FILES = [
  "Deep_Sea_Visitor.webp",
  "Steel_Cushion.webp",
  "sunna_card.webp",
  "The_Restrained.webp",
  "weapon_Metanukimorphosis.webp",
  "weapon_Practiced_Perfection.webp",
  "Weapon_Roaring_Fur-nace.webp",
  "Weapon_S_1371.webp",
  "zzz_Bellicose_Blaze.webp",
  "zzz_Blazing_Laurel.webp",
  "zzz_Cloudcleave_Radiance.webp",
  "zzz_Cordis_Germina.webp",
  "zzz_Dreamlit_Hearth.webp",
  "zzz_Elegent_Vanity.webp",
  "zzz_flamemaker_shaker.webp",
  "zzz_Flight_of_Fancy.webp",
  "zzz_Fusion_Compiler.webp",
  "zzz_Hailstorm_Shrine.webp",
  "zzz_Half-Sugar_Bunny.webp",
  "zzz_Heartstring_Nocturne.webp",
  "zzz_Ice_Jade_Teapot.webp",
  "zzz_Kraken-s_Cradle.webp",
  "zzz_Myriad.webp",
  "zzz_Riot_Suppressor_Mark_VI.webp",
  "zzz_Severed_Innocence.webp",
  "ZZZ_Spectral_Gaze.webp",
  "zzz_stinger.webp",
  "zzz_The_Brimstone.webp",
  "zzz_Thoughtbop.webp",
  "zzz_Timeweaver.webp",
  "zzz_tusks_of_fury.webp",
  "zzz_Weeping_Cradle.webp",
  "zzz_Wrathful_Vajra.webp",
  "zzz_yesterday_calls.webp",
  "zzz_Zanshin_Herb_Case.webp",
];

/** id/label từ tên file (không extension); label thay _ bằng space */
function getWEngineLabelFromFile(filename) {
  const base = getNameFromFile(filename);
  return base.replace(/_/g, " ");
}

export const W_ENGINES = [
  { id: "", label: "—", image: null },
  ...W_ENGINE_FILES.map((file) => {
    const id = getNameFromFile(file);
    return {
      id,
      label: getWEngineLabelFromFile(file),
      image: `/w-engine/${encodeURIComponent(file)}`,
    };
  }),
];

export function getWEngineById(id) {
  if (!id) return null;
  return W_ENGINES.find((w) => w.id === id) ?? null;
}
