import { gamePaths, publicCopy } from "../../shared/publicPages.js";
import { landingCatalog } from "./landingCatalog.mjs";
import { test, expect } from "@playwright/test";

for (const width of [390, 1366]) {
  test("landing demo, game links and OBS setup at " + width, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const catalogs = [];
    const themeFiles = [];
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      if (url.origin !== baseURL) return route.abort();
      if (url.pathname.startsWith("/assets/SiteTheme-")) themeFiles.push(url.pathname);
      if (url.pathname === "/api/characters") catalogs.push(url.searchParams.get("game"));
      if (url.pathname === "/api/characters") return route.fulfill({ json: landingCatalog(url.searchParams.get("game")) });
      if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {} });
      return route.continue();
    });
    await page.goto("/?lang=vi");
    const preview = page.locator("#demo");
    const targets = preview.locator(".landing-targets button");
    const undo = preview.getByRole("button", { name: "Hoàn tác" });
    await expect(preview.locator(".obs-widget")).toBeVisible();
    expect([...catalogs]).toEqual(["gi"]);
    await expect(page.locator(".landing-reel .obs-widget")).toHaveCount(0);
    await page.locator(".landing-brand").focus();
    const sequence = width === 390
      ? ["select", ".landing-primary", ".landing-login", "a[href='#features']", "a[href='#how-it-works']"]
      : ["a[href='#features']", "a[href='#how-it-works']", "a[href='/showcase']", "select", ".landing-login", ".landing-primary"];
    for (const selector of sequence) {
      await page.keyboard.press("Tab");
      await expect(page.locator("header " + selector)).toBeFocused();
    }
    await page.locator(".landing-game-list button").last().focus();
    await page.keyboard.press("Tab");
    await expect(targets.first()).toBeFocused();
    await expect(undo).toBeDisabled();
    await targets.nth(1).click();
    await preview.getByRole("button", { name: /Thắng · Arlecchino/ }).click();
    await expect(targets.first()).toContainText("Furina ×12");
    await expect(targets.nth(1)).toContainText("Arlecchino ×13");
    const badges = preview.locator(".compact-pair [data-gi-character-badge]");
    await expect(badges.nth(0)).toContainText("12");
    await expect(badges.nth(1)).toContainText("13");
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
    expect(themeFiles).toEqual([]);
    expect(catalogs.sort()).toEqual(["gi", "hsr", "ww", "zzz"]);
    await page.locator(".landing-faq summary").first().click();
    await expect(page.locator(".landing-faq p").first()).toBeVisible();
    await expect(page.locator("header .landing-primary")).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test("OBS setup links to troubleshooting and custom counters in English", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL) return route.abort();
    if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {} });
    return route.continue();
  });
  await page.goto("/?lang=en");
  const setup = page.locator("#how-it-works");
  await setup.getByRole("link", { name: /Fix a blank/ }).click();
  await expect(page.getByRole("heading", { name: "If the source stays blank" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Genshin Impact counter on YouTube/ })).toHaveAttribute("href", "https://youtu.be/jO1WVv4kI30");
  await page.goBack();
  await setup.getByRole("link", { name: /custom counters/ }).click();
  await expect(page).toHaveURL(baseURL + "/guides/custom-counters?lang=en");
  await expect(page.getByRole("heading", { name: "Why is X3 missing from OBS?" })).toBeVisible();
});

test("calculator handles empty, invalid and guaranteed results guidance", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/tools/50-50-calculator?lang=en");
  const output = page.locator("output");
  await page.getByLabel("Wins").fill("0");
  await page.getByLabel("Losses").fill("0");
  await expect(output).toContainText("No 50/50");
  await page.getByLabel("Wins").fill("-1");
  await expect(output).toContainText("whole numbers");
  await page.getByLabel("Wins").fill("24");
  await page.getByLabel("Losses").fill("16");
  await expect(output).toContainText("60%");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole("link", { name: /How to add/ }).click();
  await expect(page.getByText(/1920 × 1080/)).toBeVisible();
});

test("landing respects an existing selected game", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("selectedGame", "hsr"));
  await page.route("**/api/characters?*", route => route.fulfill({ json: landingCatalog("hsr") }));
  await page.goto("/?lang=en");
  await expect(page.locator(".landing-game-list [aria-pressed=true]")).toContainText("Honkai");
});

for (const [path, game] of Object.entries(gamePaths)) {
  test("direct game preview and registration " + game, async ({ page, baseURL }) => {
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      if (url.origin !== baseURL) return route.abort();
      if (url.pathname === "/api/characters") return route.fulfill({ json: landingCatalog(url.searchParams.get("game")) });
      if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {} });
      return route.continue();
    });
    await page.goto(path + "?lang=en");
    await expect(page.locator("h1")).toHaveText(publicCopy("en").pages[path][0]);
    await expect(page.locator("#demo .obs-widget")).toHaveAttribute("data-game", game);
    const buttons = page.locator(".landing-preview-controls button");
    await buttons.nth(1).click();
    await expect(page.locator(".landing-summary")).toContainText("59%");
    await buttons.last().click();
    await expect(page.locator(".landing-summary")).toContainText("60%");
    await page.locator(".landing-hero .landing-primary").click();
    await expect(page).toHaveURL(baseURL + "/register?lang=en");
    expect(await page.evaluate(() => localStorage.getItem("selectedGame"))).toBe(game);
  });
}
