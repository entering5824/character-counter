export function createScoresRepository(db) {
  const collection = db.collection("scores");

  return {
    collection,
    find: (userId, game, counterId = "default") => collection.findOne({
      userId,
      game,
      counterId,
    }),
    upsert: (filter, update) => collection.findOneAndUpdate(
      filter,
      update,
      { upsert: true, returnDocument: "after", includeResultMetadata: false },
    ),
    compareAndSwap: (filter, update) => collection.findOneAndUpdate(
      filter,
      update,
      { upsert: false, returnDocument: "after", includeResultMetadata: false },
    ),
    get: (userId, game, counterId = "default") => collection.findOne({ userId, game, counterId }),
    aggregate: (pipeline) => collection.aggregate(pipeline).toArray(),
    list: (query = {}, limit = 10000) => collection
      .find(query)
      .sort({ updatedAt: -1 })
      .limit(limit)
      .toArray(),
    countCharacterReferences(game, slug) {
      const token = `character:${slug}`;
      return collection.countDocuments({
        game,
        $or: [
          { [`characterScores.${slug}`]: { $exists: true } },
          { "history.standard": token },
          { "history.limited": token },
        ],
      });
    },
  };
}
