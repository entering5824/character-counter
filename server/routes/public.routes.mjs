import { normalizeGame } from "../utils/slug.mjs";
import { serializeScore } from "../services/scores.service.mjs";

export function registerPublicRoutes({ app, runtime, asyncRoute, publicStatsRateLimit, fail, scoreTotalExpression }) {
  let publicStatsCache = null;

  app.get("/api/public/stats", publicStatsRateLimit, asyncRoute(async (_req, res) => {
    if (publicStatsCache?.expiresAt > Date.now()) return res.json(publicStatsCache.value);
    const weekAgo = new Date(Date.now() - 604800000);
    const [users, scores] = await Promise.all([
      runtime.usersRepository.collection.aggregate([{ $match: { active: { $ne: false } } }, { $group: { _id: null, total: { $sum: 1 }, since: { $min: "$createdAt" } } }]).next(),
      runtime.scoresService.aggregate([{ $project: { game: 1, userId: 1, updatedAt: 1, total: scoreTotalExpression } }, { $facet: { totals: [{ $group: { _id: "$game", total: { $sum: "$total" } } }], active: [{ $match: { updatedAt: { $gte: weekAgo } } }, { $group: { _id: "$userId" } }, { $count: "count" }] } }]),
    ]);
    const totals = { zzz: 0, gi: 0, hsr: 0, ww: 0 };
    for (const row of scores[0]?.totals || []) totals[row._id] = Number(row.total || 0);
    const value = { totalUniqueStreamers: users?.total || 0, totalPullsTracked: totals, activeLast7Days: scores[0]?.active?.[0]?.count || 0, since: users?.since || null };
    publicStatsCache = { value, expiresAt: Date.now() + 60_000 };
    res.json(value);
  }));

  app.get("/api/public/profiles/:owner/:game", publicStatsRateLimit, asyncRoute(async (req, res) => {
    const game = normalizeGame(req.params.game);
    if (!game) fail(404, "profile not found");
    const owner = await runtime.usersRepository.findByUsername(req.params.owner, { password: 0 });
    if (!owner || owner.active === false) fail(404, "profile not found");
    const [score, pool] = await Promise.all([runtime.scoresService.get(owner._id, game, "default"), runtime.rollPoolsService.get(game)]);
    const main = serializeScore(score, pool.selected);
    res.json({ owner: owner.username, game, main: { scores: main.scores } });
  }));
}
