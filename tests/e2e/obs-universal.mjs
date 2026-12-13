import assert from "node:assert/strict";
import { build, launchBrowser } from "../support/browser.mjs";
import { preview } from "vite";
import { buildObsPath } from "../../frontend/src/features/obs/obsUrl.js";

const scope = { owner: "hxrmtgenter" };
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
    const layouts = new Map();
    for (const legacy of [false, true]) {
      for (const stats of [true, false]) {
        const path = buildObsPath(game, scope, { stats, engines: false, animate: false }) + "&lang=vi#source";
        await page.goto(origin + (legacy ? "/en" : "") + path);
        const overlay = page.locator(`html[lang="en"] .obs-page[data-obs-game="${game}"]`);
        await overlay.locator('[data-stat="noDoi"]').filter({ hasText: "3" }).waitFor();
        const content = await overlay.textContent();
        assert.match(content, /DOUBLE3TRIPLE2/);
        assert.equal(await page.locator("html").getAttribute("data-obs-animate"), "0");
        assert.equal(content.includes("WIN"), stats);
        assert.equal(page.url(), origin + path);
        const layout = await overlay.evaluate(async root => {
          await document.fonts.ready;
          return Array.from(root.querySelectorAll("text, image"), node => ({
            value: node.getAttribute("href") || node.textContent,
            bounds: node.getBoundingClientRect().toJSON(),
          }));
        });
        if (legacy) assert.deepEqual(layout, layouts.get(stats));
        else layouts.set(stats, layout);
      }
    }
    console.log(game, "OK");
  }
  for (const prefix of ["/en/obs", "/obs"]) {
    await page.goto(origin + prefix + "?owner=demo&animate=light#preview");
    await page.waitForURL(origin + "/obs/zzz?owner=demo&animate=light#preview");
    await page.locator('.obs-page[data-light="true"]').waitFor();
  }
  await page.goto(origin + "/en/obs/unknown");
  await page.getByText("Unsupported game").waitFor();
  assert.equal(page.url(), origin + "/obs/unknown");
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
  const path = buildObsPath("ww", scope);
  assert.equal(await page.locator(".cc-onboarding-url").innerText(), origin + path);
  assert.equal(await page.locator(".cc-onboarding-panel select").count(), 1);
  const effects = page.getByLabel("Hiệu ứng OBS");
  await effects.selectOption("light");
  assert.equal(await page.locator(".cc-onboarding-url").innerText(), origin + buildObsPath("ww", scope, {animate:"light"}));
  await effects.selectOption("full");
  assert.equal(await page.locator(".cc-onboarding-link").getAttribute("href"), path);
  await page.getByRole("button", { name: "Sao chép URL" }).click();
  assert.equal(await page.evaluate(() => /** @type {Window & {copiedUrl?: string}} */ (window).copiedUrl), origin + path);
  await page.getByRole("button", { name: "Vào trang chủ" }).click();
  const link = page.locator('.cc-home-admin-menu a[href*="/obs/"]');
  assert.equal(await link.getAttribute("href"), path);
  await page.goto(origin + "/?lang=en");
  assert.equal(await link.getAttribute("href"), path);
  console.log("Dashboard OK");
} finally {
  await browser?.close();
  await server.close();
}
