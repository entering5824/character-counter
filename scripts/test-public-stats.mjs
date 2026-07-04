import assert from "node:assert/strict";
import {
  buildPublicEventStatsPipeline,
  buildStreamerCountPipeline,
  getPublicStats,
} from "../server/public-stats.mjs";
import { createFixedWindowRateLimiter } from "../server/rate-limit.mjs";

assert.ok(buildStreamerCountPipeline("Admin").some((stage) => stage.$count === "count"));
assert.ok(buildPublicEventStatsPipeline(new Date()).some((stage) => stage.$facet));

const usersCollection = {
  aggregate() {
    return { async toArray() { return [{ count: 12 }]; } };
  },
};
const eventsCollection = {
  aggregate() {
    return {
      async toArray() {
        return [{
          totalPullsTracked: [{ _id: "zzz", total: 99 }, { _id: "gi", total: 5 }],
          activeLast7Days: [{ count: 4 }],
          since: [{ date: new Date("2026-06-01T00:00:00.000Z") }],
        }];
      },
    };
  },
};
const stats = await getPublicStats(usersCollection, eventsCollection, "admin");
assert.deepEqual(Object.keys(stats), ["totalUniqueStreamers", "totalPullsTracked", "activeLast7Days", "since"]);
assert.deepEqual(stats.totalPullsTracked, { zzz: 99, gi: 5, hsr: 0, ww: 0 });
assert.equal(JSON.stringify(stats).includes("owner"), false);
assert.equal(JSON.stringify(stats).includes("username"), false);
assert.equal(JSON.stringify(stats).includes("poolId"), false);

let currentTime = 0;
const limiter = createFixedWindowRateLimiter({ limit: 2, windowMs: 60_000, now: () => currentTime });
function makeResponse() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(key, value) { this.headers[key] = value; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}
const request = { ip: "127.0.0.1" };
let nextCalls = 0;
assert.equal(limiter(request, makeResponse(), () => { nextCalls += 1; }), undefined);
assert.equal(limiter(request, makeResponse(), () => { nextCalls += 1; }), undefined);
const limitedResponse = makeResponse();
limiter(request, limitedResponse, () => { nextCalls += 1; });
assert.equal(limitedResponse.statusCode, 429);
assert.equal(nextCalls, 2);
currentTime = 60_000;
limiter(request, makeResponse(), () => { nextCalls += 1; });
assert.equal(nextCalls, 3);

console.log("[test-public-stats] all assertions passed");
