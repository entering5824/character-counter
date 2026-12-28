import { test, expect } from "@playwright/test";
import { resolve } from "node:path";
import { createApp } from "../../backend/src/app.mjs";
import { landingCatalog } from "./landingCatalog.mjs";

test("closed registration keeps the demo available and never requests credentials", async ({ page }) => {
  const app = createApp({ users: {}, complete: true, registration: { enabled: false },
    staticRoot: resolve("dist"), sessionSecret: "temporary-fixture-for-registration-state" });
  const server = app.listen(0, "127.0.0.1");
  try {
    await new Promise(resolve => server.once("listening", resolve));
    const origin = "http://127.0.0.1:" + server.address().port;
    const forbidden = [];
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      if (url.hostname === "challenges.cloudflare.com" || url.pathname === "/api/auth/register") forbidden.push(url.pathname);
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/api/characters") return route.fulfill({ json: landingCatalog(url.searchParams.get("game")) });
      return route.continue();
    });
    const response = await page.goto(origin + "/?lang=en");
    expect(await response.text()).not.toContain('href="/register');
    await page.locator(".landing-hero .landing-primary").click();
    await expect(page.locator("#demo")).toBeInViewport();
    await page.locator(".landing-preview-controls button").first().click();
    await expect(page.locator('a[href^="/register"]')).toHaveCount(0);
    await page.goto(origin + "/register?lang=en");
    await expect(page.locator("h1")).toHaveText("Registration is temporarily unavailable.");
    await expect(page.locator("input[type=password]")).toHaveCount(0);
    await page.locator(".cc-auth-form a[href='/login']").click();
    await expect(page.locator("#login-password")).toBeVisible();
    await expect(page.locator('a[href^="/register"]')).toHaveCount(0);
    expect(forbidden).toEqual([]);
  } finally {
    server.close();
  }
});
