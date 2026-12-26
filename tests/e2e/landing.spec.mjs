import { landingCatalog } from "./landingCatalog.mjs";
import { test, expect } from "@playwright/test";

for (const width of [390, 1366]) {
  test("landing demo, game links and OBS setup at " + width, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      if (url.origin !== baseURL) return route.abort();
      if (url.pathname === "/api/characters") return route.fulfill({ json: landingCatalog(url.searchParams.get("game")) });
      if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {} });
      return route.continue();
    });
    await page.goto("/?lang=vi");
    const preview = page.locator("#demo");
    const targets = preview.locator(".landing-targets button");
    const undo = preview.getByRole("button", { name: "Hoàn tác" });
    await expect(undo).toBeDisabled();
    await targets.nth(1).click();
    await preview.getByRole("button", { name: /Thắng · Arlecchino/ }).click();
    await expect(targets.first()).toContainText("Furina ×12");
    await expect(targets.nth(1)).toContainText("Arlecchino ×13");
    await expect(preview.getByRole("status")).toContainText("61%");
    await preview.getByRole("button", { name: /Thua/ }).click();
    await expect(preview.getByRole("status")).toContainText("17 thua");
    await undo.click();
    await undo.click();
    await expect(undo).toBeDisabled();
    await expect(preview.getByRole("status")).toContainText("60%");
    const games = page.locator(".landing-game-list button");
    await expect(games).toHaveCount(4);
    for (const [i, id] of ["gi", "hsr", "zzz", "ww"].entries()) {
      await games.nth(i).click();
      await expect(preview.locator(".obs-widget")).toHaveAttribute("data-game", id);
      await expect(preview.locator('image[href^="/obs-art/' + id + '/"]')).toHaveCount(9);
      await expect(page.locator(".landing-settings dd").first()).toContainText("/obs/" + id + "?");
    }
    await page.locator("header a[href='#how-it-works']").click();
    await expect(page.locator("#how-it-works h2")).toBeInViewport();
    await expect(page.locator(".landing-settings dd")).toHaveText([/owner=demo/, "1920 px", "1080 px"]);
    await page.locator(".landing-reel a").first().click();
    await expect(preview.locator(".obs-widget")).toBeInViewport();
    await expect(preview.locator(".obs-widget")).toHaveAttribute("data-game", "gi");
    await page.locator(".landing-faq summary").first().click();
    await expect(page.locator(".landing-faq p").first()).toBeVisible();
    await expect(page.locator("header .landing-primary")).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}
