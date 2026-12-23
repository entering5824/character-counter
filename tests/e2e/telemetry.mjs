import assert from "node:assert/strict";
import { resolve } from "node:path";
import { build, preview } from "vite";
import { launchBrowser } from "../support/browser.mjs";

// Build separately: the ordinary distribution must never contain the fixture DSN.
process.env.VITE_SENTRY_DSN = "https://public@telemetry.invalid/1";
const config = { configFile: "frontend/vite.config.js", logLevel: /** @type {const} */ ("error"),
  build: { outDir: resolve("node_modules/.cache/test-telemetry") } };
await build(config);
const server = await preview({ ...config, preview: { host: "127.0.0.1", port: 0 } });
let browser;
try {
  browser = await launchBrowser();
  const page = await browser.newPage({ serviceWorkers: "block" });
  const origin = new URL(server.resolvedUrls.local[0]).origin;
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.hostname === "telemetry.invalid") return route.fulfill({ json: {}, headers: { "Access-Control-Allow-Origin": "*" } });
    if (url.origin !== origin) return route.abort();
    if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {} });
    return route.continue();
  });
  await page.goto(origin + "/login?token=private-example");
  await page.locator("#login-password").waitFor();
  const pending = page.waitForRequest(req => req.url().startsWith("https://telemetry.invalid/") && req.method() === "POST", { timeout: 10000 });
  await page.evaluate(() => window.dispatchEvent(new ErrorEvent("error", { error: new TypeError("private-example") })));
  const body = (await pending).postData();
  assert.match(body, /web exception/);
  assert.doesNotMatch(body, /private-example|Authorization|password/);
  console.log("Browser Sentry envelope verified locally");
} finally {
  await browser?.close();
  await server.close();
}
