import { migrateScore, receiptLifetime, scopeOf } from "./events.mjs";

export function createCounterRepositories(db, client) {
  const scores = db.collection("scores");
  const receipts = db.collection("mutation_receipts");
  const characters = db.collection("characters");
  return {
    characters: { findActive: (game, slug) => characters.findOne({ game, slug, active: true }) },
    scores: {
      find: (userId, game, counterId) => scores.findOne({ userId, game, counterId }),
      async ensure(userId, game, counterId) {
        const now = new Date();
        const scope = { userId, game, counterId };
        try {
          const row = await scores.findOne(scope, { projection: { "history.source": 1 } });
          if (row) {
            if (row.history?.source !== "pull_events") await migrateScore(db, client, row._id);
            return;
          }
          // Serialize first writes with account removal to prevent orphaned scores.
          await client.withSession(session => session.withTransaction(async () => {
            const owner = await db.collection("users").updateOne({ _id: userId, active: { $ne: false } },
              { $currentDate: { lastActiveAt: true } }, { session });
            if (!owner.matchedCount) throw Object.assign(Error("account unavailable"), { status: 401 });
            await scores.updateOne(scope, { $setOnInsert: {
              ...scope, summary: { win: 0, lose: 0, x2: 0, x3: 0 }, characterScores: {}, equipmentScores: {},
              history: { source: "pull_events" }, revision: 0, createdAt: now, updatedAt: now,
            } }, { upsert: true, session });
          }));
        } catch (error) {
          if (error.code !== 11000 || !await scores.findOne({ ...scope, "history.source": "pull_events" })) throw error;
        }
      },
      listEvents(scope, before, limit) {
        const page = before ? { $or: [
          { revision: { $lt: before.revision } },
          { revision: before.revision, sequence: { $lt: before.sequence } },
        ] } : {};
        return db.collection("pull_events").find({ ...scope, ...page }, {
          projection: { _id: 0, userId: 0 },
        }).sort({ revision: -1, sequence: -1 }).limit(limit).toArray();
      },
      async acknowledged(scope, clientMutationId) {
        return Boolean(await receipts.findOne({ ...scopeOf(scope), clientMutationId }, { projection: { _id: 1 } }));
      },
      async compareAndSwap(filter, update, { events = [], clientMutationId }) {
        const scope = scopeOf(filter);
        const revision = filter.revision ?? { $exists: false };
        return client.withSession(session => session.withTransaction(async () => {
          if (clientMutationId && await receipts.findOne({ ...scope, clientMutationId }, { session })) {
            return scores.findOne(scope, { session });
          }
          const saved = await scores.findOneAndUpdate({ ...scope, revision, "history.source": "pull_events" }, update,
            { session, returnDocument: "after" });
          if (!saved) return null;
          const timestamp = saved.updatedAt;
          if (events.length) {
            const rows = events.map((event, sequence) => ({
              ...scope, ...event, revision: saved.revision, sequence, timestamp,
            }));
            await db.collection("pull_events").insertMany(rows, { session });
          }
          if (clientMutationId) await receipts.insertOne({
            ...scope, clientMutationId, revision: saved.revision, expiresAt: new Date(timestamp.getTime() + receiptLifetime),
          }, { session });
          return saved;
        }, { writeConcern: { w: "majority" } }));
      },
    },
  };
}
