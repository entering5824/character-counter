import { landingCatalog } from "./landingCatalog.mjs";
import { test, expect } from "@playwright/test";
import { buildObsPath } from "../../frontend/src/features/obs/core/obsUrl.js";

// Keep the OS and browser identical to the reviewed baselines.
test.skip(process.platform !== "win32", "Windows Chromium baselines run in the visual job");
const user = { id: "sample", username: "sample", role: "user" };

test.beforeEach(async ({ page, baseURL }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL) return route.abort();
    const fixtures = {
      "/api/auth/session": { user },
      "/api/public/stats": { totalPullsTracked: { gi: 1234, ww: 90 }, totalUniqueStreamers: 42, activeLast7Days: 6 },
      "/api/characters": { limited: [{ slug: "sample", name: "Sample", rarity: 5, pool: "limited" }], standard: [] },
      "/api/state": { authenticated: true, main: { revision: 1, selected: ["sample"], scores: { win: 5, lose: 1, noDoi: 3, noBa: 2, sample: 4 } } },
    };
    if (url.pathname.startsWith("/api/")) return route.fulfill({ json: fixtures[url.pathname] || {} });
    return route.continue();
  });
});

for (const width of [390, 1366]) {
  for (const view of ["landing", "dashboard"]) {
    test(view + " at " + width, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      if (view === "landing") await page.route("**/api/characters?*", route =>
        route.fulfill({ json: landingCatalog(new URL(route.request().url()).searchParams.get("game")) }));
      if (view === "dashboard") await page.addInitScript(account => {
        localStorage.setItem("authUser", JSON.stringify({ ...account, token: "fixture" }));
        localStorage.setItem("selectedGame", "zzz");
        localStorage.setItem("obs-layout-choice:v1:sample", "seen");
      }, user);
      await page.goto("/?lang=vi");
      await expect(page.locator(view === "dashboard" ? '.cc-home-dashboard-grid[aria-busy="false"]' : ".landing-login")).toBeVisible();
      if (view === "landing") await expect(page.locator(".landing-preview-stage .obs-widget")).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await expect(page).toHaveScreenshot(view + "-" + width + ".png", { maxDiffPixelRatio: 0.003 });
    });
  }
  for (const route of ["login", "showcase"]) {
    test(route + " at " + width, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/" + route + "?lang=vi");
      await expect(page.locator(route === "login" ? "#login-password" : ".public-stats")).toBeVisible();
      if (route === "login" && width === 1366) await expect(page.locator(".cc-showcase .compact-pair")).toHaveCount(2);
      await page.evaluate(() => document.fonts.ready);
      await expect(page).toHaveScreenshot(route + "-" + width + ".png", { fullPage: true, maxDiffPixelRatio: 0.003 });
    });
  }
}

for (const game of ["gi", "hsr", "zzz", "ww"]) {
  for (const layout of ["compact", "compact-limited", "compact-columns"]) {
    test(game + " " + layout, async ({ page }) => {
      await page.setViewportSize({ width: 1920, height: 1080 });
      await page.goto(buildObsPath(game, { owner: "sample" }, { layout, animate: false }));
      await expect(page.locator('[data-stat="rate"]').first()).toHaveText("83%");
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator(".obs-widget").first()).toHaveScreenshot(game + "-" + layout + ".png", { maxDiffPixelRatio: 0.002 });
    });
  }
}
