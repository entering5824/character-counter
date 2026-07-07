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
          retentionOwners: [{ _id: "alice", firstSeen: new Date("2026-06-02T00:00:00.000Z"), lastSeen: new Date("2026-07-01T00:00:00.000Z"), activeDays: ["2026-06-02", "2026-07-01"], eventCount: 8 }],
          moderationSignals: [{ _id: "alice", eventCount: 8, scoreDeltaCount: 3, resetLikeCount: 1, obsViewCount: 2, lastSeen: new Date("2026-07-01T00:00:00.000Z") }],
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
  admin_action: 0,
});
assert.deepEqual(summary.totalScoreDeltaByGame, { zzz: 3, gi: 0, hsr: 0, ww: 0 });
assert.deepEqual(summary.topActiveOwners, [{ owner: "alice", eventCount: 8 }]);
assert.equal(summary.retention.totalOwners, 1);
assert.equal(summary.retention.cohorts[0].retentionRate, 100);
assert.equal(summary.retention.stickyOwners[0].owner, "alice");
assert.equal(summary.moderationSignals[0].owner, "alice");
assert.equal(summary.moderationSignals[0].riskScore > 0, true);
const csv = summaryToCsv(summary);
assert.match(csv, /^section,dimension,value/);
assert.match(csv, /daily_active_owners,2026-06-02,2/);
assert.match(csv, /events_by_type,login,4/);
assert.match(csv, /score_delta_by_game,zzz,3/);
assert.match(csv, /top_active_owners,alice,8/);
assert.match(csv, /retention,7d/);
assert.match(csv, /moderation_signal,alice/);

console.log("[test-analytics] all assertions passed");
