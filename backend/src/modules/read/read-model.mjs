import { customScoreEntries, readCustomCounters } from "../../../../shared/counters/customCounters.js";
import { GAME_ID_ALIASES as GAME_ALIASES, canonicalGameId as canonicalGame } from "../../../../shared/games/ids.js";
export { canonicalGame };

function publicAssetUrl(base, path, game, folder, slug) {
  if (base && typeof base === "object") {
    if (Object.hasOwn(GAME_ALIASES, game)) {
      const prefix = game + "/" + folder + "/";
      const normalized = typeof path === "string" ? path.toLowerCase() : "";
      if (game === "gi" && folder === "equipment" && base.giWeapons) {
        const filename = normalized.split("/").pop().replace(/\.[^.]+$/, "");
        const match = base.giWeapons.get(filename) || base.giWeapons.get(slug);
        if (match) return publicAssetUrl(base.base, match);
      }
      if (game === "gi" && folder === "equipment" && /^gi\/weapons\/[a-z0-9-]+\.(webp|png|jpe?g|avif|gif)$/.test(normalized)) {
        return publicAssetUrl(base.base, normalized);
      }
      if (normalized.startsWith(prefix) && /^[a-z0-9-]+\.(webp|png|jpe?g|avif|gif)$/.test(normalized.slice(prefix.length))) {
        return publicAssetUrl(base.base, game === "gi" ? normalized : path);
      }
      if (typeof slug === "string" && /^[a-z0-9-]+$/i.test(slug)) {
        return publicAssetUrl(base.base, prefix + slug.toLowerCase() + ".webp");
      }
    }
    return null;
  }
  if (!base || !path || path.startsWith("/") || path.includes("\\") || path.split("/").some((part) => part === "." || part === "..")) return null;
  return `${base.replace(/\/+$/, "")}/${path.split("/").map(encodeURIComponent).join("/")}`;
}

/** @typedef {string | {base: string, refreshWeapons?: (game: string) => Promise<void>}} AssetSource */

/** @param {import("mongodb").Document} doc @param {AssetSource} [assetBaseUrl] */
export function characterView(doc, assetBaseUrl = "") {
  const image = publicAssetUrl(assetBaseUrl, doc.imagePath, doc.game, "characters", doc.slug);
  const weapon = doc.signatureWeapon;
  const weaponImage = publicAssetUrl(assetBaseUrl, weapon?.imagePath, doc.game, "equipment", weapon?.slug);
  const equipment = weapon ? { ...weapon, relation: "signature", image: weaponImage, equipmentImageUrl: weaponImage, id: weapon.slug } : null;
  return {
    id: String(doc._id), game: doc.game, slug: doc.slug, name: doc.name,
    aliases: Array.isArray(doc.aliases) ? doc.aliases : [], element: doc.element ?? null, rarity: doc.rarity ?? null,
    pool: doc.pool ?? "unknown", poolType: doc.pool === "standard" ? "standard" : "limited",
    order: Number(doc.order || 0), sortOrder: Number(doc.order || 0), imagePath: doc.imagePath ?? null,
    image, characterImageUrl: image, signatureWeapon: weapon ?? null, equipment, equipmentId: weapon?.slug || "",
    rosterSelected: doc.rosterSelected === true, rosterOrder: doc.rosterOrder ?? null, rosterUpdatedAt: doc.rosterUpdatedAt || null, rosterUpdatedBy: doc.rosterUpdatedBy || null, active: doc.active !== false, isActive: doc.active !== false,
    revision: Number(doc.revision || 0), createdAt: doc.createdAt || null, updatedAt: doc.updatedAt || null,
  };
}

function count(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.min(99999, Math.trunc(number))) : 0;
}

export function scoreView(score, selected) {
  return {
    selected,
    scores: {
      win: count(score?.summary?.win), lose: count(score?.summary?.lose),
      noDoi: count(score?.summary?.x2), noBa: count(score?.summary?.x3),
      ...(score?.game === "gi" || score?.summary?.blas != null ? { blas: count(score?.summary?.blas) } : {}),
      standardHistory: (score?.history?.standard || []).map((entry) => String(entry).replace(/^character:/, "")),
      limitedHistory: (score?.history?.limited || []).map((entry) => String(entry).replace(/^equipment:/, "eq:").replace(/^character:/, "")),
      ...(score?.characterScores || {}),
      ...customScoreEntries(readCustomCounters(customScoreEntries(score?.customCounters))),
      ...Object.fromEntries(Object.entries(score?.equipmentScores || {}).map(([key, value]) => [`eq:${key}`, value])),
    },
    revision: Number(score?.revision || 0), updatedAt: score?.updatedAt || null,
  };
}

export function createReadModel({ characters, scores, assetBaseUrl = /** @type {AssetSource} */ ("") }) {
  return {
    async catalog(gameValue, poolValue) {
      const game = canonicalGame(gameValue);
      if (!game) throw Object.assign(new Error("invalid game"), { status: 400 });
      const pool = ["limited", "standard"].includes(poolValue) ? poolValue : null;
      const [docs] = await Promise.all([characters.findCatalog(game, pool), typeof assetBaseUrl === "object" && assetBaseUrl?.refreshWeapons?.(game)]);
      const items = docs.map((doc) => characterView(doc, assetBaseUrl));
      const weapons = [...new Map(items.filter((item) => item.equipment).map((item) => [item.equipment.slug, item.equipment])).values()];
      return { game, limited: items.filter((item) => item.pool !== "standard"), standard: items.filter((item) => item.pool === "standard"), weapons };
    },
    async state({ owner, game, counterId, authenticated }) {
      const [score, docs] = await Promise.all([
        scores.find(owner._id, game, counterId),
        characters.findAll(game),
      ]);
      const selected = docs.filter((doc) => doc.rosterSelected === true)
        .sort((a, b) => (a.rosterOrder ?? Number.MAX_SAFE_INTEGER) - (b.rosterOrder ?? Number.MAX_SAFE_INTEGER) || Number(a.order || 0) - Number(b.order || 0) || a.slug.localeCompare(b.slug))
        .map((doc) => doc.slug);
      const rosterLatest = docs.filter((doc) => doc.rosterUpdatedAt).sort((a, b) => new Date(b.rosterUpdatedAt).getTime() - new Date(a.rosterUpdatedAt).getTime())[0];
      const revision = docs.reduce((sum, doc) => sum + Number(doc.revision || 0), 0);
      const mapping = Object.fromEntries(docs.map((doc) => [doc.slug, doc.signatureWeapon?.slug || ""]));
      const mappingUpdatedAt = docs.map((doc) => doc.updatedAt).filter(Boolean).sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0] || null;
      /** @type {ReturnType<typeof scoreView> & { acknowledgedMutationIds?: string[] }} */
      const main = scoreView(score, selected);
      // Only the signed-in counter needs the acknowledgement ledger for offline replay.
      if (authenticated) main.acknowledgedMutationIds = score?.acknowledgedMutationIds || [];
      return {
        authenticated, owner: owner.username, poolOwner: rosterLatest?.rosterUpdatedBy || null,
        main: { ...main, sharedPool: true, poolRevision: revision, poolUpdatedAt: rosterLatest?.rosterUpdatedAt || null, characterEquipment: mapping, characterWEngines: mapping, equipmentRevision: revision, equipmentUpdatedAt: mappingUpdatedAt },
        count: { win: main.scores.win, lose: main.scores.lose, x2: main.scores.noDoi, x3: main.scores.noBa, text: "" },
      };
    },
  };
}
