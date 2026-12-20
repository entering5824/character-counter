import { canonicalGame, characterView } from "../read/read-model.mjs";

const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };

export function rosterSnapshot(game, docs) {
  const selectedDocs = docs.filter((doc) => doc.rosterSelected === true).sort((a, b) => (a.rosterOrder ?? Number.MAX_SAFE_INTEGER) - (b.rosterOrder ?? Number.MAX_SAFE_INTEGER) || Number(a.order || 0) - Number(b.order || 0) || a.slug.localeCompare(b.slug));
  const latest = docs.filter((doc) => doc.rosterUpdatedAt).sort((a, b) => new Date(b.rosterUpdatedAt).getTime() - new Date(a.rosterUpdatedAt).getTime())[0];
  return { game, selected: selectedDocs.map((doc) => doc.slug), limited: selectedDocs.filter((doc) => doc.pool !== "standard").map((doc) => doc.slug), standard: selectedDocs.filter((doc) => doc.pool === "standard").map((doc) => doc.slug), revision: docs.reduce((sum, doc) => sum + Number(doc.revision || 0), 0), updatedBy: latest?.rosterUpdatedBy || null, updatedAt: latest?.rosterUpdatedAt || null };
}

export function createRosterService({ repository, assetBaseUrl = /** @type {import("../read/read-model.mjs").AssetSource} */ (""), validateEquipmentAssets = undefined }) {
  async function replace(gameValue, selected, actor, expectedRevision, equipmentChanges = {}, settings = false) {
    const game = canonicalGame(gameValue);
    if (!game || !Array.isArray(selected) || selected.length > 1000 || selected.some((slug) => typeof slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) || new Set(selected).size !== selected.length) fail(400, "invalid roster selection");
    if (expectedRevision !== undefined && (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0)) fail(400, "invalid roster revision");
    if (!equipmentChanges || typeof equipmentChanges !== "object" || Array.isArray(equipmentChanges) || Object.keys(equipmentChanges).length > 1000) fail(400, "invalid equipment changes");
    const changes = {};
    for (const [slug, weapon] of Object.entries(equipmentChanges)) {
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) fail(400, "invalid character slug");
      if (weapon === null) { changes[slug] = null; continue; }
      if (typeof weapon !== "object" || typeof weapon.name !== "string" || !weapon.name.trim() || weapon.name.trim().length > 160 || typeof weapon.slug !== "string" || weapon.slug.length > 160 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(weapon.slug) || typeof weapon.imagePath !== "string" || !weapon.imagePath || weapon.imagePath.length > 500 || weapon.imagePath.startsWith("/") || weapon.imagePath.includes("\\") || weapon.imagePath.split("/").some((part) => !part || part === "." || part === "..")) fail(400, "equipment requires a name, slug and image");
      changes[slug] = { slug: weapon.slug, name: weapon.name.trim(), imagePath: weapon.imagePath };
    }
    const paths = Object.values(changes).filter(Boolean).map((weapon) => weapon.imagePath);
    if (paths.length && validateEquipmentAssets) await validateEquipmentAssets(game, paths);
    const docs = await repository.replace({ game, selected, actor, expectedRevision, equipmentChanges: changes, settings });
    return { ...rosterSnapshot(game, docs), characters: docs.map((doc) => characterView(doc, assetBaseUrl)) };
  }
  return {
    async get(gameValue) {
      const game = canonicalGame(gameValue);
      if (!game) fail(400, "invalid game");
      const docs = await repository.list(game);
      return { ...rosterSnapshot(game, docs), characters: docs.map((doc) => characterView(doc, assetBaseUrl)) };
    },
    replace,
    saveSettings(game, payload, actor) {
      if (!Number.isSafeInteger(payload?.expectedRevision) || payload.expectedRevision < 0) fail(400, "expectedRevision is required");
      return replace(game, payload.selected, actor, payload.expectedRevision, payload.equipmentChanges ?? {}, true);
    },
  };
}

export function createRosterRepository(db, client) {
  const collection = db.collection("characters");
  return {
    list: (game) => collection.find({ game }).sort({ order: 1, name: 1 }).toArray(),
    async replace({ game, selected, actor, expectedRevision, equipmentChanges = {}, settings = false }) {
      const session = client.startSession();
      try {
        return await session.withTransaction(async () => {
          const docs = await collection.find({ game }, { session }).toArray();
          if (expectedRevision !== undefined && rosterSnapshot(game, docs).revision !== expectedRevision) fail(409, "roster changed; reload before saving");
          const bySlug = new Map(docs.map((doc) => [doc.slug, doc]));
          if (selected.some((slug) => !bySlug.has(slug) || (bySlug.get(slug).active === false && bySlug.get(slug).rosterSelected !== true))) fail(409, "roster contains unavailable characters");
          if (settings && selected.some((slug) => Number(bySlug.get(slug).rarity) === 4)) fail(400, "4-star characters cannot be selected in Settings");
          for (const slug of Object.keys(equipmentChanges)) {
            if (!bySlug.has(slug) || Number(bySlug.get(slug).rarity) === 4) fail(400, "invalid equipment character");
            const weapon = equipmentChanges[slug];
            if (weapon && docs.some((doc) => doc.slug !== slug && (Object.hasOwn(equipmentChanges, doc.slug) ? equipmentChanges[doc.slug] : doc.signatureWeapon)?.slug === weapon.slug)) fail(409, "equipment slug belongs to another character");
          }
          const order = new Map(selected.map((slug, index) => [slug, index]));
          const now = new Date();
          const patchFor = (doc) => ({ rosterSelected: order.has(doc.slug), rosterOrder: order.get(doc.slug) ?? null, rosterUpdatedBy: actor, rosterUpdatedAt: now, ...(Object.hasOwn(equipmentChanges, doc.slug) ? { signatureWeapon: equipmentChanges[doc.slug] === null ? null : { ...(doc.signatureWeapon?.slug === equipmentChanges[doc.slug].slug ? doc.signatureWeapon : {}), ...equipmentChanges[doc.slug] }, updatedAt: now } : {}) });
          if (docs.length) {
            const operations = docs.map((doc) => ({ updateOne: { filter: { _id: doc._id }, update: { $set: patchFor(doc), $inc: { revision: 1 } } } }));
            await collection.bulkWrite(operations, { session, ordered: true });
          }
          return docs.map((doc) => ({ ...doc, ...patchFor(doc), revision: Number(doc.revision || 0) + 1 }));
        });
      } finally { await session.endSession(); }
    },
  };
}
