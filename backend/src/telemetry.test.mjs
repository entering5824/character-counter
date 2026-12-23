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
      { filename: "https://secret/assets/demo.js?token=secret", lineno: 2, context_line: "secret" },
      { filename: "https://secret/u/secret" },
    ] } }] },
  }, "obs");
  assert.doesNotMatch(JSON.stringify(event), /secret/);
  assert.equal(event.exception.values[0].stacktrace.frames[0].filename, "assets/demo.js");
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
  reportServerError(new TypeError("secret-password"));
  await flushTelemetry();
  assert.match(payload, /api exception/);
  assert.doesNotMatch(payload, /secret-password|username|Authorization/);
});
