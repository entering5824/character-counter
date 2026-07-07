import assert from "node:assert/strict";
import { getProductionReadinessIssues, getServerConfig } from "../server/config.mjs";
import { createHttpMetrics } from "../server/observability.mjs";
import { BACKUP_VERSION, computeBackupChecksum, validateBackupPayload } from "../server/ops.mjs";

const devConfig = getServerConfig({ NODE_ENV: "development" });
assert.equal(devConfig.port, 8787);
assert.deepEqual(getProductionReadinessIssues(devConfig), ["MONGODB_URI is required."]);
assert.equal(devConfig.requestBodyLimit, "2mb");
assert.equal(devConfig.rateLimits.write, 240);

const prodConfig = getServerConfig({
  NODE_ENV: "production",
  PORT: "99999",
  MONGODB_URI: "mongodb://example",
});
assert.equal(prodConfig.port, 65535);
assert.equal(prodConfig.trustProxy, true);
assert.deepEqual(getProductionReadinessIssues(prodConfig), []);

const backup = {
  version: BACKUP_VERSION,
  scope: { owner: "alice", game: "zzz" },
  counts: { mainStates: 0, countSummaries: 0, equipmentLinks: 0, obsPresets: 0, obsMarketplace: 0, streamSessions: 0 },
  data: { mainStates: [], countSummaries: [], equipmentLinks: [], obsPresets: [], obsMarketplace: [], streamSessions: [] },
};
const checksum = computeBackupChecksum(backup);
assert.equal(validateBackupPayload({ ...backup, checksum }).ok, true);
assert.equal(validateBackupPayload({ ...backup, checksum: "bad" }).ok, false);
assert.match(validateBackupPayload(backup).warnings[0], /no checksum/i);

let now = 1_000;
const metrics = createHttpMetrics({ now: () => now, startedAt: now });
const listeners = {};
const req = { method: "GET", path: "/api/state", requestId: "r1" };
const res = {
  statusCode: 200,
  on(name, fn) { listeners[name] = fn; },
};
let nextCalled = false;
metrics.middleware(req, res, () => { nextCalled = true; });
assert.equal(nextCalled, true);
now += 42;
listeners.finish();
const snapshot = metrics.getSnapshot();
assert.equal(snapshot.totalRequests, 1);
assert.equal(snapshot.statusBuckets["2xx"], 1);
assert.equal(snapshot.latency.p95Ms, 42);
assert.equal(snapshot.routes[0].route, "GET /api/state");

console.log("[test-production-hardening] all assertions passed");
