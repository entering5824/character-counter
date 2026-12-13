import assert from "node:assert/strict";
import { build, launchBrowser } from "../support/browser.mjs";
import { preview } from "vite";
import { buildObsPath } from "../../frontend/src/features/obs/obsUrl.js";

const scope = { owner: "hxrmtgenter" };
assert.equal(buildObsPath("ww", scope, { language: "en" }), "/en/obs/ww?stats=1&engines=1&owner=hxrmtgenter");
assert.equal(buildObsPath("ww", scope), "/obs/ww?stats=1&engines=1&owner=hxrmtgenter");
const server = await preview({ build, configFile: "frontend/vite.config.js", preview: { host: "127.0.0.1", port: 0 } });
const origin = new URL(server.resolvedUrls.local[0]).origin;
let browser;
try {
  browser = await launchBrowser();
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === "/api/characters") return route.fulfill({ json: {
      limited: [{ slug: "sample", name: "Sample", pool: "limited", rarity: 5 }], standard: [],
    } });
    if (url.pathname === "/api/state") return route.fulfill({ json: {
      main: { selected: ["sample"], scores: { noDoi: 3, noBa: 2, win: 5, lose: 1 } },
    } });
    if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {} });
    return route.continue();
  });
  for (const game of ["ww", "zzz", "gi", "hsr"]) {
    for (const language of ["en", "vi"]) {
      for (const stats of [true, false]) {
        const path = buildObsPath(game, scope, { language, stats, engines: false, animate: false });
        await page.goto(origin + path);
        const overlay = page.locator(`html[lang="${language}"] .obs-page[data-obs-game="${game}"]`);
        await overlay.locator('[data-stat="noDoi"]').filter({ hasText: "3" }).waitFor();
        const content = await overlay.textContent();
        assert.match(content, language === "en" ? /DOUBLE3TRIPLE2/ : /NỔ ĐÔI3NỔ BA2/);
        assert.equal(content.includes("WIN"), stats);
        assert.equal(page.url(), origin + path);
      }
    }
    console.log(game, "OK");
  }
  const user = { username: scope.owner, role: "user", token: "mock" };
  await page.route("**/api/auth/session", route => route.fulfill({ json: { user } }));
  await page.addInitScript(account => {
    localStorage.setItem("authUser", JSON.stringify(account));
    localStorage.setItem("selectedGame", "ww");
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async value => { /** @type {Window & {copiedUrl?: string}} */ (window).copiedUrl = value; } },
    });
  }, user);
  await page.goto(origin);
  const selector = page.getByLabel("Ngôn ngữ overlay");
  assert.equal(await selector.inputValue(), "vi");
  await selector.selectOption("en");
  const path = buildObsPath("ww", scope, { language: "en" });
  assert.equal(await page.locator(".cc-onboarding-url").innerText(), origin + path);
  assert.equal(await page.locator(".cc-onboarding-link").getAttribute("href"), path);
  await page.getByRole("button", { name: "Sao chép URL" }).click();
  assert.equal(await page.evaluate(() => /** @type {Window & {copiedUrl?: string}} */ (window).copiedUrl), origin + path);
  await page.getByRole("button", { name: "Vào trang chủ" }).click();
  assert.equal(await page.locator(".cc-home-admin-menu a", { hasText: "Overlay OBS (EN)" }).getAttribute("href"), path);
  console.log("Dashboard OK");
} finally {
  await browser?.close();
  await server.close();
}
