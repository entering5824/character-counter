import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { gunzipSync } from "node:zlib";
import { initTelemetry, reportServerError, flushTelemetry } from "./telemetry.mjs";
import { safeEvent } from "../../shared/telemetry.js";

test("browser telemetry only retains app frame coordinates", () => {
  const event = safeEvent({ request: { url: "secret" }, user: { id: "secret" }, breadcrumbs: ["secret"],
    exception: { values: [{ type: "TypeError", value: "secret", stacktrace: { frames: [
      { filename: "https://secret/assets/demo-ABcd1234.js?token=secret", lineno: 2, context_line: "secret" },
      { filename: "https://secret/u/secret" },
    ] } }] },
  }, "obs");
  assert.doesNotMatch(JSON.stringify(event), /secret/);
  assert.equal(event.exception.values[0].stacktrace.frames[0].filename, "assets/demo-ABcd1234.js");
});

test("unknown input stays private while distinct failures remain distinguishable", () => {
  const input = { event_id: "secret", timestamp: "secret", platform: "secret",
    request: { headers: { Authorization: "Bearer secret" } }, extra: { password: "secret" },
    user: { email: "secret@example.org" }, tags: { owner: "secret" }, contexts: { trace: "secret" },
    exception: { values: [{ type: "secret", value: "mongodb://secret@db", stacktrace: { frames: [
      { filename: "/home/secret/backend/src/app.mjs?token=secret", lineno: 81, colno: "secret", vars: { secret: true } },
      { filename: "/backend/src/../../secret.js" },
    ] } }] } };
  const event = safeEvent(input, "api", { method: "secret", source: "secret", path: "/api/secret",
    code: "secret", commit: "secret", status: 123456 });
  assert.doesNotMatch(JSON.stringify(event), /secret|123456|mongodb|Bearer/);
  assert.equal(event.exception.values[0].stacktrace.frames.length, 1);
  assert.equal(event.exception.values[0].stacktrace.frames[0].lineno, 81);
  assert.equal(event.exception.values[0].type, "Error");
  assert.equal(event.tags.area, "other");
  assert.equal(event.release, undefined);
  const obs = safeEvent(input, "obs", { path: "/obs/zzz?owner=secret", source: "rejection" });
  assert.equal(obs.tags.source, "rejection");
  assert.equal(obs.tags.area, "obs");
  assert.doesNotMatch(JSON.stringify(obs), /secret/);
  assert.notDeepEqual(event.fingerprint, obs.fingerprint);
  assert.equal(safeEvent({}, "web"), null);
});

test("Sentry Node delivers sanitized errors to a local receiver", async t => {
  let payload = "";
  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = Buffer.concat(chunks);
    payload += (req.headers["content-encoding"] === "gzip" ? gunzipSync(body) : body).toString();
    res.end("{}");
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const address = server.address();
  assert.ok(address && typeof address === "object");
  await initTelemetry("http://public@127.0.0.1:" + address.port + "/1");
  reportServerError(Object.assign(new TypeError("secret-password"), { code: "ECONNRESET" }),
    { method: "GET", path: "/api/public/profiles/secret-password", status: 503 });
  await flushTelemetry();
  assert.match(payload, /api · public · GET · 503 · Connection reset/);
  assert.match(payload, /"error_code":"ECONNRESET"/);
  assert.doesNotMatch(payload, /secret-password|username|Authorization/);
});
