import { test, expect } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { createApp } from "../../backend/src/app.mjs";
import { landingCatalog } from "./landingCatalog.mjs";

test("optional measurements omit cookies and referrer and respect GPC", async ({ page }) => {
  const app = createApp({
    users: {}, sessionSecret: "local-only-measurements-fixture-12345678", measurements: true,
    staticRoot: fileURLToPath(new URL("../../dist/", import.meta.url)),
  });
  const server = app.listen(0, "127.0.0.1");
  try {
    await new Promise(resolve => server.once("listening", resolve));
    const origin = "http://127.0.0.1:" + server.address().port;
    const calls = [];
    await page.context().addCookies([{ name: "sample", value: "private", url: origin }]);
    await page.route("**/*", async route => {
      const req = route.request();
      const url = new URL(req.url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/api/measurements") {
        calls.push({ body: req.postDataJSON(), headers: await req.allHeaders() });
        return route.continue();
      }
      if (url.pathname === "/api/characters") return route.fulfill({ json: landingCatalog(url.searchParams.get("game")) });
      if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {} });
      return route.continue();
    });
    const ok = page.waitForResponse(r => r.url() === origin + "/api/measurements" && r.status() === 204);
    await page.goto(origin + "/?lang=en&example=private");
    await ok;
    const increment = page.locator(".landing-preview-controls button").first();
    await increment.click();
    await increment.click();
    await page.locator(".landing-save").click();
    await expect.poll(() => calls.map(c => c.body.label)).toContain("register_view");
    expect(calls.filter(c => !/^(LCP|INP|CLS)_/.test(c.body.label)).map(c => c.body.label).sort())
      .toEqual(["demo", "landing", "register_click", "register_view"]);
    for (const { body, headers } of calls) {
      expect(Object.keys(body)).toEqual(["label"]);
      expect(headers.cookie).toBeUndefined();
      expect(headers.referer).toBeUndefined();
    }
    await page.addInitScript(() => Object.defineProperty(navigator, "globalPrivacyControl", { value: true }));
    await page.goto(origin);
    await increment.click();
    await page.locator(".landing-save").click();
    await expect(page.locator("h1")).toBeVisible();
    expect(calls.filter(c => ["landing", "demo", "register_click", "register_view"].includes(c.body.label))).toHaveLength(4);
  } finally {
    server.close();
  }
});
