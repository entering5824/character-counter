import { test, expect } from "@playwright/test";
import { resolve } from "node:path";
import { createApp } from "../../backend/src/app.mjs";

test.use({ serviceWorkers: "allow" });

test("a first visit keeps the calculator usable offline without storing private URLs", async ({ page, context }) => {
  const app = createApp({ users: {}, staticRoot: resolve("dist"),
    sessionSecret: "offline-test-application-secret-only-12345" });
  const server = app.listen(0, "127.0.0.1");
  try {
    await new Promise(resolve => server.once("listening", resolve));
    const origin = "http://127.0.0.1:" + server.address().port;
    const path = "/tools/50-50-calculator?lang=en";
    await page.goto(origin + path);
    await expect(page.getByLabel("Wins")).toBeVisible();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, undefined, { timeout: 8000 });
    await page.evaluate(async () => {
      await Promise.all(["/api/auth/session", "/health", "/status", "/obs/gi?owner=private-name"]
        .map(path => fetch(path).then(response => response.text())));
    });
    const keys = () => page.evaluate(async () => {
      const all = await Promise.all((await caches.keys()).map(async key => (await caches.open(key)).keys()));
      return all.flat().map(request => request.url);
    });
    await expect.poll(keys).toContain(origin + path);
    const dependencies = await page.evaluate(() => performance.getEntriesByType("resource")
      .map(entry => entry.name).filter(name => /\/assets\/.*\.(css|js)$/.test(name)));
    expect(dependencies.length).toBeGreaterThan(0);
    await expect.poll(keys).toEqual(expect.arrayContaining(dependencies));
    const cached = await keys();
    expect(cached.some(url => /private-name|\/api\/|\/health|\/status/.test(url))).toBe(false);
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.clearBrowserCache");
    await context.setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByLabel("Wins").fill("24", { timeout: 8000 });
    await page.getByLabel("Losses").fill("16");
    await expect(page.locator("output")).toContainText("60%");
  } finally {
    server.close();
  }
});
