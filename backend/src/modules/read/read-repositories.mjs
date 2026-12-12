
export function createReadRepositories(db) {
  const characters = db.collection("characters");
  const scores = db.collection("scores");
  return {
    characters: {
      findCatalog: (game, pool) => characters.find({ game, active: true, ...(pool ? { pool } : {}) }).sort({ pool: 1, order: 1, name: 1 }).toArray(),
      findAll: (game) => characters.find({ game }).sort({ order: 1, name: 1 }).toArray(),
    },
    scores: { find: (userId, game, counterId) => scores.findOne({ userId, game, counterId }) },
  };
}
