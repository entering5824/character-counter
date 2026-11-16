import { canonicalGame, characterView } from "../read-model.mjs";

const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };

export function rosterSnapshot(game, docs) {
  const selectedDocs = docs.filter((doc) => doc.rosterSelected === true).sort((a, b) => (a.rosterOrder ?? Number.MAX_SAFE_INTEGER) - (b.rosterOrder ?? Number.MAX_SAFE_INTEGER) || Number(a.order || 0) - Number(b.order || 0) || a.slug.localeCompare(b.slug));
  const latest = docs.filter((doc) => doc.rosterUpdatedAt).sort((a, b) => new Date(b.rosterUpdatedAt) - new Date(a.rosterUpdatedAt))[0];
  return { game, selected: selectedDocs.map((doc) => doc.slug), limited: selectedDocs.filter((doc) => doc.pool !== "standard").map((doc) => doc.slug), standard: selectedDocs.filter((doc) => doc.pool === "standard").map((doc) => doc.slug), revision: docs.reduce((sum, doc) => sum + Number(doc.revision || 0), 0), updatedBy: latest?.rosterUpdatedBy || null, updatedAt: latest?.rosterUpdatedAt || null };
}

export function createRosterService({ repository, assetBaseUrl = "" }) {
  return {
    async get(gameValue) {
      const game = canonicalGame(gameValue);
      if (!game) fail(400, "invalid game");
      const docs = await repository.list(game);
      return { ...rosterSnapshot(game, docs), characters: docs.map((doc) => characterView(doc, assetBaseUrl)) };
    },
    async replace(gameValue, selected, actor, expectedRevision) {
      const game = canonicalGame(gameValue);
      if (!game || !Array.isArray(selected) || selected.length > 1000 || selected.some((slug) => typeof slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) || new Set(selected).size !== selected.length) fail(400, "invalid roster selection");
      if (expectedRevision !== undefined && (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0)) fail(400, "invalid roster revision");
      const docs = await repository.replace({ game, selected, actor, expectedRevision });
      return rosterSnapshot(game, docs);
    },
  };
}

export function createRosterRepository(db, client) {
  const collection = db.collection("characters");
  return {
    list: (game) => collection.find({ game }).sort({ order: 1, name: 1 }).toArray(),
    async replace({ game, selected, actor, expectedRevision }) {
      const session = client.startSession();
      try {
        return await session.withTransaction(async () => {
          const docs = await collection.find({ game }, { session }).toArray();
          if (expectedRevision !== undefined && rosterSnapshot(game, docs).revision !== expectedRevision) fail(409, "roster changed; reload before saving");
          const bySlug = new Map(docs.map((doc) => [doc.slug, doc]));
          if (selected.some((slug) => !bySlug.has(slug) || (bySlug.get(slug).active === false && bySlug.get(slug).rosterSelected !== true))) fail(409, "roster contains unavailable characters");
          const order = new Map(selected.map((slug, index) => [slug, index]));
          const now = new Date();
          if (docs.length) {
            const operations = docs.map((doc) => ({ updateOne: { filter: { _id: doc._id }, update: { $set: { rosterSelected: order.has(doc.slug), rosterOrder: order.get(doc.slug) ?? null, rosterUpdatedBy: actor, rosterUpdatedAt: now }, $inc: { revision: 1 } } } }));
            await collection.bulkWrite(operations, { session, ordered: true });
          }
          return docs.map((doc) => ({ ...doc, rosterSelected: order.has(doc.slug), rosterOrder: order.get(doc.slug) ?? null, rosterUpdatedBy: actor, rosterUpdatedAt: now, revision: Number(doc.revision || 0) + 1 }));
        });
      } finally { await session.endSession(); }
    },
  };
}
