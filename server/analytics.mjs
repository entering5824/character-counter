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

export function buildAnalyticsPipeline(start, end) {
  return [
    { $match: { ts: { $gte: start, $lte: end } } },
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
      },
    },
  ];
}

function toCountMap(rows) {
  return new Map((rows ?? []).map((row) => [row._id, Number(row.count ?? 0)]));
}

export async function getAnalyticsSummary(eventsCollection, now = new Date()) {
  const { start, end } = getAnalyticsWindow(now);
  const [result = {}] = await eventsCollection
    .aggregate(buildAnalyticsPipeline(start, end))
    .toArray();

  const dailyCounts = toCountMap(result.dailyActiveOwners);
  const dailyActiveOwners = Array.from({ length: 30 }, (_, index) => {
    const date = getUtcDateKey(new Date(start.getTime() + index * DAY_MS));
    return { date, count: dailyCounts.get(date) ?? 0 };
  });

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
    dailyActiveOwners,
    totalEventsByType,
    totalScoreDeltaByGame,
    topActiveOwners,
  };
}
