import { ObjectId } from "mongodb";

const oid = (value) => ObjectId.isValid(String(value)) ? new ObjectId(String(value)) : null;

export function createCharactersRepository(db, client) {
  const collection = db.collection("characters");

  return {
    collection,
    findCatalog: (game, pool = null) => collection
      .find({ game, active: true, ...(pool ? { pool } : {}) })
      .sort({ pool: 1, order: 1, name: 1 })
      .toArray(),
    findAllByGame: (game) => collection
      .find({ game })
      .sort({ order: 1, name: 1 })
      .toArray(),
    findById: (id) => oid(id) ? collection.findOne({ _id: oid(id) }) : null,
    findBySlug: (game, slug, activeOnly = false) => collection.findOne({
      game,
      slug,
      ...(activeOnly ? { active: true } : {}),
    }),
    async list(filter, offset, limit) {
      const [items, total] = await Promise.all([
        collection
          .find(filter)
          .sort({ order: 1, name: 1, _id: 1 })
          .skip(offset)
          .limit(limit)
          .toArray(),
        collection.countDocuments(filter),
      ]);

      return { items, total };
    },
    insert: (doc) => collection.insertOne(doc),
    updateById(id, patch, expectedRevision) {
      const _id = oid(id);
      if (!_id) return null;

      return collection.findOneAndUpdate(
        { _id, ...(expectedRevision === undefined ? {} : { revision: expectedRevision }) },
        { $set: patch, $inc: { revision: 1 } },
        { returnDocument: "after", includeResultMetadata: false },
      );
    },
    deleteById: (id, expectedRevision) => oid(id)
      ? collection.deleteOne({ _id: oid(id), ...(expectedRevision === undefined ? {} : { revision: expectedRevision }) })
      : Promise.resolve({ deletedCount: 0 }),
    bulkWrite: (operations) => operations.length
      ? collection.bulkWrite(operations, { ordered: false })
      : Promise.resolve({ modifiedCount: 0 }),
    async replaceRoster(game, requested, updatedBy, expectedRevision) {
      if (!client) throw new Error("A MongoDB client is required for roster transactions");
      const session = client.startSession();
      try {
        return await session.withTransaction(async () => {
          const docs = await collection.find({ game }, { session }).toArray();
          const revision = docs.reduce((sum, doc) => sum + Number(doc.revision || 0), 0);
          if (expectedRevision !== undefined && revision !== expectedRevision) throw Object.assign(new Error("roster changed; reload before saving"), { status: 409 });
          const bySlug = new Map(docs.map((doc) => [doc.slug, doc]));
          const selected = [...new Set(requested)].filter((slug) => {
            const doc = bySlug.get(slug);
            return doc && (doc.active !== false || doc.rosterSelected === true);
          });
          const positions = new Map(selected.map((slug, index) => [slug, index]));
          if (docs.length) {
            // Every roster writer touches every document in the game inside one
            // transaction, so concurrent selections conflict and retry as a unit.
            await collection.bulkWrite(docs.map((doc) => ({ updateOne: {
              filter: { _id: doc._id },
              update: { $set: { rosterSelected: positions.has(doc.slug), rosterOrder: positions.get(doc.slug) ?? null, rosterUpdatedBy: updatedBy, rosterUpdatedAt: new Date() }, $inc: { revision: 1 } },
            } })), { session });
          }
          return selected;
        });
      } finally { await session.endSession(); }
    },
  };
}
