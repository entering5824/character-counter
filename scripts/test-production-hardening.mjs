import assert from "node:assert/strict";
import { createCorsOptions, getProductionReadinessIssues, getServerConfig } from "../server/config.mjs";
import { createHttpMetrics } from "../server/observability.mjs";
import { BACKUP_VERSION, computeBackupChecksum, validateBackupPayload } from "../server/ops.mjs";

const devConfig = getServerConfig({ NODE_ENV: "development" });
assert.equal(devConfig.port, 8787);
assert.deepEqual(getProductionReadinessIssues(devConfig), ["MONGODB_URI is required."]);

const prodConfig = getServerConfig({
  NODE_ENV: "production",
  PORT: "99999",
  MONGODB_URI: "mongodb://example",
  SESSION_SECRET: "01234567890123456789012345678901",
  CORS_ORIGIN: "https://example.com,https://admin.example.com",
  RATE_LIMIT_WRITE: "300",
});
assert.equal(prodConfig.port, 65535);
assert.equal(prodConfig.rateLimits.write, 300);
assert.deepEqual(getProductionReadinessIssues(prodConfig), []);
const strictSentryConfig = getServerConfig({
  NODE_ENV: "production",
  MONGODB_URI: "mongodb://example",
  SESSION_SECRET: "01234567890123456789012345678901",
  CORS_ORIGIN: "https://example.com",
  REQUIRE_SENTRY: "true",
});
assert.match(getProductionReadinessIssues(strictSentryConfig).join(" "), /SENTRY_DSN/);
const corsOptions = createCorsOptions(prodConfig);
await new Promise((resolve, reject) => corsOptions.origin("https://example.com", (error, allowed) => (error ? reject(error) : allowed ? resolve() : reject(new Error("not allowed")))));
await assert.rejects(
  () => new Promise((resolve, reject) => corsOptions.origin("https://evil.example", (error) => (error ? reject(error) : resolve()))),
  /CORS origin blocked/,
);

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
