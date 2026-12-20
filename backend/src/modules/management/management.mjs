import { GAME_IDS } from "../../../../shared/games/ids.js";
import { canonicalGameId as canonicalGame } from "../../../../shared/games/ids.js";

const fail = (message) => { throw Object.assign(new Error(message), { status: 400 }); };
function parseDate(value, end = false) {
  if (!value) return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) fail("invalid date filter");
  const date = new Date(`${value}T${end ? "23:59:59.999" : "00:00:00.000"}Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) fail("invalid date filter");
  return date;
}

const scoreTotal = { $add: [
  { $sum: { $map: { input: { $objectToArray: { $ifNull: ["$characterScores", {}] } }, as: "item", in: { $toDouble: "$$item.v" } } } },
  { $sum: { $map: { input: { $objectToArray: { $ifNull: ["$equipmentScores", {}] } }, as: "item", in: { $toDouble: "$$item.v" } } } },
  ...["win", "lose", "x2", "x3"].map((field) => ({ $toDouble: { $ifNull: [`$summary.${field}`, 0] } })),
] };

export function createManagementService({ repository }) {
  return {
    async summary(query = {}) {
      const start = parseDate(query.startDate);
      const end = parseDate(query.endDate, true);
      if (start && end && start > end) fail("invalid date range");
      const game = query.game ? canonicalGame(query.game) : null;
      if (query.game && !game) fail("invalid game");
      const owner = typeof query.owner === "string" ? query.owner.trim() : "";
      const match = {};
      if (game) match.game = game;
      if (start || end) match.updatedAt = { ...(start ? { $gte: start } : {}), ...(end ? { $lte: end } : {}) };
      if (owner) { const user = await repository.findOwner(owner); match.userId = user?._id ?? { $in: [] }; }
      const [result] = await repository.aggregate([
        { $match: match },
        { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "owner" } },
        { $unwind: { path: "$owner", preserveNullAndEmptyArrays: true } },
        { $project: { owner: { $ifNull: ["$owner.username", "unknown"] }, game: 1, updatedAt: 1, total: scoreTotal } },
        { $facet: { total: [{ $count: "count" }], games: [{ $group: { _id: "$game", total: { $sum: "$total" } } }], owners: [{ $group: { _id: "$owner", total: { $sum: "$total" } } }, { $sort: { total: -1 } }], daily: [{ $group: { _id: { date: { $dateToString: { date: "$updatedAt", format: "%Y-%m-%d" } }, owner: "$owner" } } }, { $group: { _id: "$_id.date", count: { $sum: 1 } } }, { $sort: { _id: 1 } }] } },
      ]);
      const totals = Object.fromEntries(GAME_IDS.map(id => [id, 0]));
      for (const row of result?.games || []) if (Object.hasOwn(totals, row._id)) totals[row._id] = Number(row.total || 0);
      return { filters: { startDate: query.startDate || null, endDate: query.endDate || null, game, owner: owner || null }, scoreSnapshotCount: result?.total?.[0]?.count || 0, totalScoreByGame: totals, dailySnapshotOwners: (result?.daily || []).map((row) => ({ date: row._id, count: row.count })), highestScoreAccounts: (result?.owners || []).map((row) => ({ owner: row._id, scoreTotal: row.total })) };
    },
    async health() {
      const started = performance.now();
      const collections = Object.fromEntries(await Promise.all(["users", "characters", "scores"].map(async (name) => [name, await repository.count(name)])));
      return { ok: true, db: repository.databaseName, connected: true, collections, latencyMs: Math.round(performance.now() - started) };
    },
  };
}

export function createManagementRepository(db) {
  return {
    databaseName: db.databaseName,
    findOwner: (username) => db.collection("users").findOne({ username }, { projection: { _id: 1 } }),
    aggregate: (pipeline) => db.collection("scores").aggregate(pipeline).toArray(),
    count: (name) => db.collection(name).countDocuments(),
  };
}
