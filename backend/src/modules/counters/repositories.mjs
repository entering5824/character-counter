
export function createCounterRepositories(db) {
  const scores = db.collection("scores");
  const characters = db.collection("characters");
  return {
    characters: { findActive: (game, slug) => characters.findOne({ game, slug, active: true }) },
    scores: {
      find: (userId, game, counterId) => scores.findOne({ userId, game, counterId }),
      async ensure(userId, game, counterId) {
        const now = new Date();
        try {
          await scores.updateOne({ userId, game, counterId }, { $setOnInsert: { userId, game, counterId, summary: { win: 0, lose: 0, x2: 0, x3: 0 }, characterScores: {}, equipmentScores: {}, history: { standard: [], limited: [] }, revision: 0, createdAt: now, updatedAt: now } }, { upsert: true });
        } catch (error) { if (error.code !== 11000) throw error; }
      },
      compareAndSwap({ userId, game, counterId, revision }, update) {
        const revisionFilter = revision === undefined ? { revision: { $exists: false } } : { revision };
        return scores.findOneAndUpdate({ userId, game, counterId, ...revisionFilter }, update, { returnDocument: "after", includeResultMetadata: false });
      },
    },
  };
}
