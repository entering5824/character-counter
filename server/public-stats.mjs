import { ALLOWED_GAMES } from "./game-scope.mjs";

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function buildStreamerCountPipeline(adminUsername) {
  return [
    {
      $match: {
        username: { $type: "string", $ne: "" },
        $expr: { $ne: [{ $toLower: "$username" }, String(adminUsername).toLowerCase()] },
      },
    },
    { $group: { _id: { $toLower: "$username" } } },
    { $count: "count" },
  ];
}

export function buildPublicEventStatsPipeline(activeSince) {
  return [
    {
      $facet: {
        totalPullsTracked: [
          { $match: { type: "score_delta", "meta.delta": { $gt: 0 } } },
          { $group: { _id: "$game", total: { $sum: "$meta.delta" } } },
        ],
        activeLast7Days: [
          { $match: { ts: { $gte: activeSince } } },
          { $group: { _id: "$owner" } },
          { $count: "count" },
        ],
        since: [
          { $group: { _id: null, date: { $min: "$ts" } } },
        ],
      },
    },
  ];
}

export async function getPublicStats(usersCollection, eventsCollection, adminUsername, now = new Date()) {
  const activeSince = new Date(now.getTime() - SEVEN_DAYS_MS);
  const [streamerRows, eventRows] = await Promise.all([
    usersCollection.aggregate(buildStreamerCountPipeline(adminUsername)).toArray(),
    eventsCollection.aggregate(buildPublicEventStatsPipeline(activeSince)).toArray(),
  ]);
  const eventResult = eventRows[0] ?? {};
  const pullsByGame = new Map(
    (eventResult.totalPullsTracked ?? []).map((row) => [row._id, Number(row.total ?? 0)]),
  );

  // Public response allowlist: never add owner, username or pool-level fields here.
  return {
    totalUniqueStreamers: Number(streamerRows[0]?.count ?? 0),
    totalPullsTracked: Object.fromEntries(
      ALLOWED_GAMES.map((game) => [game, pullsByGame.get(game) ?? 0]),
    ),
    activeLast7Days: Number(eventResult.activeLast7Days?.[0]?.count ?? 0),
    since: eventResult.since?.[0]?.date ?? null,
  };
}
