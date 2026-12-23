import { GAME_IDS } from "../../../../shared/games/ids.js";
import { readScore } from "../counters/events.mjs";
import { canonicalGame, scoreView } from "../read/read-model.mjs";

const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };

export function createPublicService({ repository, now = () => new Date() }) {
  let cachedStats;
  let expiresAt = 0;
  let pending;
  async function loadStats() {
    const timestamp = now().getTime();
    if (timestamp < expiresAt) return cachedStats;
    if (!pending) {
      pending = repository.publicStats(new Date(timestamp - 604800000))
        .then(result => {
          cachedStats = result;
          expiresAt = now().getTime() + 30_000;
          return result;
        })
        .finally(() => { pending = undefined; });
    }
    return pending;
  }
  return {
    async profile(username, gameValue) {
      const game = canonicalGame(gameValue);
      if (!game || typeof username !== "string" || !username.trim() || username.length > 80) fail(404, "profile not found");
      const owner = await repository.findOwner(username.trim());
      if (!owner || owner.active === false) fail(404, "profile not found");
      const score = await repository.findScore(owner._id, game, "default");
      return { owner: owner.username, game, main: { scores: scoreView(score, []).scores } };
    },
    async stats() {
      const raw = await loadStats();
      const totalPullsTracked = Object.fromEntries(GAME_IDS.map(id => [id, 0]));
      for (const row of raw.totals || []) if (Object.hasOwn(totalPullsTracked, row._id)) totalPullsTracked[row._id] = Number(row.total || 0);
      return { totalUniqueStreamers: Number(raw.users?.total || 0), totalPullsTracked, activeLast7Days: Number(raw.active?.[0]?.count || 0), since: raw.users?.since || null };
    },
  };
}

export function createPublicRepository(db) {
  const users = db.collection("users");
  const scores = db.collection("scores");
  const scoreTotal = { $add: [
    { $sum: { $map: { input: { $objectToArray: { $ifNull: ["$characterScores", {}] } }, as: "item", in: { $toDouble: "$$item.v" } } } },
    { $sum: { $map: { input: { $objectToArray: { $ifNull: ["$equipmentScores", {}] } }, as: "item", in: { $toDouble: "$$item.v" } } } },
    ...["win", "lose", "x2", "x3"].map((field) => ({ $toDouble: { $ifNull: [`$summary.${field}`, 0] } })),
  ] };
  return {
    findOwner: (username) => users.findOne({ username }, { projection: { _id: 1, username: 1, active: 1 } }),
    findScore: (userId, game, counterId) => readScore(db, userId, game, counterId),
    async publicStats(sinceDate) {
      const [userStats, facets] = await Promise.all([
        users.aggregate([{ $match: { active: { $ne: false } } }, { $group: { _id: null, total: { $sum: 1 }, since: { $min: "$createdAt" } } }]).next(),
        scores.aggregate([{ $project: { game: 1, userId: 1, updatedAt: 1, total: scoreTotal } }, { $facet: { totals: [{ $group: { _id: "$game", total: { $sum: "$total" } } }], active: [{ $match: { updatedAt: { $gte: sinceDate } } }, { $group: { _id: "$userId" } }, { $count: "count" }] } }]).toArray(),
      ]);
      return { users: userStats, ...(facets[0] || {}) };
    },
  };
}
