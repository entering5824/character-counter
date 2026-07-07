import { EVENT_TYPES } from "./events.mjs";
import { ALLOWED_GAMES } from "./game-scope.mjs";

const DAY_MS = 24 * 60 * 60 * 1000;

function getUtcDateKey(date) {
  return date.toISOString().slice(0, 10);
}

export function getAnalyticsWindow(now = new Date()) {
  const end = new Date(now);
  const start = new Date(Date.UTC(
    end.getUTCFullYear(),
    end.getUTCMonth(),
    end.getUTCDate() - 29,
  ));
  return { start, end };
}

function buildMatch(start, end, filters = {}) {
  const match = { ts: { $gte: start, $lte: end } };
  if (filters.game) match.game = filters.game;
  if (filters.owner) match.owner = filters.owner;
  return match;
}

export function buildAnalyticsPipeline(start, end, filters = {}) {
  const match = buildMatch(start, end, filters);
  return [
    { $match: match },
    {
      $facet: {
        dailyActiveOwners: [
          {
            $group: {
              _id: {
                date: { $dateToString: { format: "%Y-%m-%d", date: "$ts", timezone: "UTC" } },
                owner: "$owner",
              },
            },
          },
          { $group: { _id: "$_id.date", count: { $sum: 1 } } },
          { $sort: { _id: 1 } },
        ],
        totalEventsByType: [
          { $match: { type: { $in: [...EVENT_TYPES] } } },
          { $group: { _id: "$type", count: { $sum: 1 } } },
        ],
        totalScoreDeltaByGame: [
          { $match: { type: "score_delta", "meta.delta": { $gt: 0 } } },
          { $group: { _id: "$game", count: { $sum: 1 } } },
        ],
        topActiveOwners: [
          { $match: { owner: { $type: "string", $ne: "" } } },
          { $group: { _id: "$owner", eventCount: { $sum: 1 } } },
          { $sort: { eventCount: -1, _id: 1 } },
          { $limit: 10 },
        ],
        retentionOwners: [
          { $match: { owner: { $type: "string", $ne: "" } } },
          {
            $group: {
              _id: "$owner",
              firstSeen: { $min: "$ts" },
              lastSeen: { $max: "$ts" },
              activeDays: {
                $addToSet: { $dateToString: { format: "%Y-%m-%d", date: "$ts", timezone: "UTC" } },
              },
              eventCount: { $sum: 1 },
            },
          },
        ],
        moderationSignals: [
          {
            $group: {
              _id: "$owner",
              eventCount: { $sum: 1 },
              scoreDeltaCount: { $sum: { $cond: [{ $eq: ["$type", "score_delta"] }, 1, 0] } },
              resetLikeCount: { $sum: { $cond: [{ $and: [{ $eq: ["$type", "score_delta"] }, { $lt: ["$meta.delta", 0] }] }, 1, 0] } },
              obsViewCount: { $sum: { $cond: [{ $eq: ["$type", "obs_view"] }, 1, 0] } },
              lastSeen: { $max: "$ts" },
            },
          },
          { $match: { _id: { $type: "string", $ne: "" } } },
          { $sort: { eventCount: -1 } },
          { $limit: 20 },
        ],
      },
    },
  ];
}

function toCountMap(rows) {
  return new Map((rows ?? []).map((row) => [row._id, Number(row.count ?? 0)]));
}

function buildDailySeries(start, end, rows) {
  const counts = toCountMap(rows);
  const startDay = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate());
  const endDay = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());
  const days = Math.max(1, Math.floor((endDay - startDay) / DAY_MS) + 1);
  return Array.from({ length: days }, (_, index) => {
    const date = getUtcDateKey(new Date(startDay + index * DAY_MS));
    return { date, count: counts.get(date) ?? 0 };
  });
}

function buildRetentionSummary(rows = [], now = new Date()) {
  const day7Cutoff = now.getTime() - 7 * DAY_MS;
  const day14Cutoff = now.getTime() - 14 * DAY_MS;
  const day30Cutoff = now.getTime() - 30 * DAY_MS;
  const totalOwners = rows.length;
  const retained7 = rows.filter((row) => row.lastSeen && new Date(row.lastSeen).getTime() >= day7Cutoff).length;
  const retained14 = rows.filter((row) => row.lastSeen && new Date(row.lastSeen).getTime() >= day14Cutoff).length;
  const retained30 = rows.filter((row) => row.lastSeen && new Date(row.lastSeen).getTime() >= day30Cutoff).length;
  const cohorts = [
    { window: "7d", owners: totalOwners, retained: retained7, retentionRate: totalOwners ? Math.round((retained7 / totalOwners) * 100) : 0 },
    { window: "14d", owners: totalOwners, retained: retained14, retentionRate: totalOwners ? Math.round((retained14 / totalOwners) * 100) : 0 },
    { window: "30d", owners: totalOwners, retained: retained30, retentionRate: totalOwners ? Math.round((retained30 / totalOwners) * 100) : 0 },
  ];
  const stickyOwners = rows
    .map((row) => ({
      owner: row._id,
      activeDays: Array.isArray(row.activeDays) ? row.activeDays.length : 0,
      eventCount: Number(row.eventCount ?? 0),
      firstSeen: row.firstSeen ? new Date(row.firstSeen).toISOString() : "",
      lastSeen: row.lastSeen ? new Date(row.lastSeen).toISOString() : "",
    }))
    .sort((a, b) => b.activeDays - a.activeDays || b.eventCount - a.eventCount)
    .slice(0, 10);
  return { totalOwners, cohorts, stickyOwners };
}

function daysBetweenUtc(a, b) {
  const start = Date.UTC(a.getUTCFullYear(), a.getUTCMonth(), a.getUTCDate());
  const end = Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate());
  return Math.floor((end - start) / DAY_MS);
}

function buildCohortRetention(rows = []) {
  const cohortMap = new Map();
  for (const row of rows) {
    if (!row.firstSeen) continue;
    const firstSeen = new Date(row.firstSeen);
    if (Number.isNaN(firstSeen.getTime())) continue;
    const cohort = getUtcDateKey(firstSeen);
    const activeDays = Array.isArray(row.activeDays) ? row.activeDays : [];
    const bucket = cohortMap.get(cohort) || { cohort, owners: 0, d0: 0, d1: 0, d7: 0, d14: 0, d30: 0 };
    bucket.owners += 1;
    const offsets = new Set(activeDays.map((day) => daysBetweenUtc(firstSeen, new Date(`${day}T00:00:00.000Z`))));
    if (offsets.has(0)) bucket.d0 += 1;
    if ([...offsets].some((offset) => offset >= 1)) bucket.d1 += 1;
    if ([...offsets].some((offset) => offset >= 7)) bucket.d7 += 1;
    if ([...offsets].some((offset) => offset >= 14)) bucket.d14 += 1;
    if ([...offsets].some((offset) => offset >= 30)) bucket.d30 += 1;
    cohortMap.set(cohort, bucket);
  }
  return Array.from(cohortMap.values())
    .sort((a, b) => b.cohort.localeCompare(a.cohort))
    .slice(0, 14)
    .map((bucket) => ({
      ...bucket,
      d1Rate: bucket.owners ? Math.round((bucket.d1 / bucket.owners) * 100) : 0,
      d7Rate: bucket.owners ? Math.round((bucket.d7 / bucket.owners) * 100) : 0,
      d14Rate: bucket.owners ? Math.round((bucket.d14 / bucket.owners) * 100) : 0,
      d30Rate: bucket.owners ? Math.round((bucket.d30 / bucket.owners) * 100) : 0,
    }));
}

function buildModerationSignals(rows = []) {
  return rows.map((row) => {
    const eventCount = Number(row.eventCount ?? 0);
    const resetLikeCount = Number(row.resetLikeCount ?? 0);
    const obsViewCount = Number(row.obsViewCount ?? 0);
    const riskScore = Math.min(100, resetLikeCount * 18 + Math.max(0, eventCount - 250) * 0.25 + Math.max(0, obsViewCount - 30) * 1.2);
    return {
      owner: row._id,
      eventCount,
      scoreDeltaCount: Number(row.scoreDeltaCount ?? 0),
      resetLikeCount,
      obsViewCount,
      riskScore: Math.round(riskScore),
      lastSeen: row.lastSeen ? new Date(row.lastSeen).toISOString() : "",
    };
  }).sort((a, b) => b.riskScore - a.riskScore || b.eventCount - a.eventCount);
}

export async function getAnalyticsSummary(eventsCollection, now = new Date(), filters = {}) {
  const explicitStart = filters.startDate ? new Date(`${filters.startDate}T00:00:00.000Z`) : null;
  const explicitEnd = filters.endDate ? new Date(`${filters.endDate}T23:59:59.999Z`) : null;
  const window = getAnalyticsWindow(now);
  const start = Number.isNaN(explicitStart?.getTime()) || !explicitStart ? window.start : explicitStart;
  const end = Number.isNaN(explicitEnd?.getTime()) || !explicitEnd ? window.end : explicitEnd;
  const [result = {}] = await eventsCollection
    .aggregate(buildAnalyticsPipeline(start, end, filters))
    .toArray();

  const dailyActiveOwners = buildDailySeries(start, end, result.dailyActiveOwners);
  const eventCounts = toCountMap(result.totalEventsByType);
  const totalEventsByType = Object.fromEntries(
    EVENT_TYPES.map((type) => [type, eventCounts.get(type) ?? 0]),
  );
  const gameCounts = toCountMap(result.totalScoreDeltaByGame);
  const totalScoreDeltaByGame = Object.fromEntries(
    ALLOWED_GAMES.map((game) => [game, gameCounts.get(game) ?? 0]),
  );
  const topActiveOwners = (result.topActiveOwners ?? []).map((row) => ({
    owner: row._id,
    eventCount: Number(row.eventCount ?? 0),
  }));

  return {
    filters: { game: filters.game || "", owner: filters.owner || "", startDate: getUtcDateKey(start), endDate: getUtcDateKey(end) },
    dailyActiveOwners,
    totalEventsByType,
    totalScoreDeltaByGame,
    topActiveOwners,
    retention: {
      ...buildRetentionSummary(result.retentionOwners, end),
      cohortMatrix: buildCohortRetention(result.retentionOwners),
    },
    moderationSignals: buildModerationSignals(result.moderationSignals),
  };
}
