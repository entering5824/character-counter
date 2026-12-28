import { test, expect } from "@playwright/test";
import axe from "axe-core";
import { paths } from "../../shared/publicPages.js";
import { landingCatalog } from "./landingCatalog.mjs";

for (const { width, lang } of [{ width: 320, lang: "vi" }, { width: 1366, lang: "en" }]) {
  test("public and sign-in accessibility " + width, async ({ page, baseURL }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const user = { username: "sample", id: "sample", role: "user" };
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      if (url.origin !== baseURL) return route.abort();
      if (url.pathname === "/api/auth/session") return route.fulfill({ json: { user } });
      if (url.pathname === "/api/state") return route.fulfill({ json: {
        authenticated: true, main: { selected: [], revision: 1, scores: { win: 2, lose: 1 } },
      } });
      if (url.pathname === "/api/characters") return route.fulfill({ json: landingCatalog(url.searchParams.get("game")) });
      if (url.pathname === "/api/public/stats") return route.fulfill({ json: {
        totalPullsTracked: { gi: 1234 }, totalUniqueStreamers: 42, activeLast7Days: 6,
      } });
      if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {} });
      return route.continue();
    });
    for (const path of [...paths, "/login", "/register", "dashboard"]) {
      if (path === "dashboard") {
        await page.evaluate(account => localStorage.setItem("authUser", JSON.stringify({ ...account, token: "fixture" })), user);
        await page.goto("/?lang=" + lang);
        await expect(page.locator('.cc-home-dashboard-grid[aria-busy="false"]')).toBeVisible();
      } else {
        await page.goto(path + "?lang=" + lang);
        await expect(page.locator("h1")).toBeVisible();
        if (path === "/") await expect(page.locator("#demo .obs-widget")).toBeVisible();
      }
      if (path === "/showcase") await expect(page.locator(".public-stats")).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await page.addScriptTag({ content: axe.source });
      const issues = await page.evaluate(async () => {
        const engine = /** @type {typeof axe} */ (Reflect.get(window, "axe"));
        const result = await engine.run(document, {
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
        });
        return result.violations.map(({ id, nodes }) => [id, nodes.length, nodes[0].target, nodes[0].failureSummary]);
      });
      expect.soft(issues, path).toEqual([]);
      expect.soft(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(width);
    }
  });
}
