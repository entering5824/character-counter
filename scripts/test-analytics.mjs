import assert from "node:assert/strict";
import {
  buildAnalyticsPipeline,
  getAnalyticsSummary,
  getAnalyticsWindow,
} from "../server/analytics.mjs";
import { summaryToCsv } from "../src/lib/analyticsCsv.js";

const now = new Date("2026-07-01T12:00:00.000Z");
const { start, end } = getAnalyticsWindow(now);
assert.equal(start.toISOString(), "2026-06-02T00:00:00.000Z");
assert.equal(end.toISOString(), now.toISOString());
const pipeline = buildAnalyticsPipeline(start, end);
const facet = pipeline.find((stage) => stage.$facet)?.$facet;
assert.ok(facet);
assert.ok(facet.topActiveOwners.some((stage) => stage.$sort?.eventCount === -1));
assert.ok(facet.totalScoreDeltaByGame.some((stage) => stage.$match?.["meta.delta"]?.$gt === 0));

let capturedPipeline;
const collection = {
  aggregate(nextPipeline) {
    capturedPipeline = nextPipeline;
    return {
      async toArray() {
        return [{
          dailyActiveOwners: [{ _id: "2026-06-02", count: 2 }],
          totalEventsByType: [{ _id: "login", count: 4 }],
          totalScoreDeltaByGame: [{ _id: "zzz", count: 3 }],
          topActiveOwners: [{ _id: "alice", eventCount: 8 }],
        }];
      },
    };
  },
};
const summary = await getAnalyticsSummary(collection, now);
assert.ok(capturedPipeline.some((stage) => stage.$facet));
assert.equal(summary.dailyActiveOwners.length, 30);
assert.deepEqual(summary.dailyActiveOwners[0], { date: "2026-06-02", count: 2 });
assert.deepEqual(summary.dailyActiveOwners.at(-1), { date: "2026-07-01", count: 0 });
assert.deepEqual(summary.totalEventsByType, {
  login: 4,
  score_delta: 0,
  settings_change: 0,
  obs_view: 0,
});
assert.deepEqual(summary.totalScoreDeltaByGame, { zzz: 3, gi: 0, hsr: 0, ww: 0 });
assert.deepEqual(summary.topActiveOwners, [{ owner: "alice", eventCount: 8 }]);
const csv = summaryToCsv(summary);
assert.match(csv, /^section,dimension,value/);
assert.match(csv, /daily_active_owners,2026-06-02,2/);
assert.match(csv, /events_by_type,login,4/);
assert.match(csv, /score_delta_by_game,zzz,3/);
assert.match(csv, /top_active_owners,alice,8/);

console.log("[test-analytics] all assertions passed");
