import assert from "node:assert/strict";
import { build, launchBrowser } from "../support/browser.mjs";
import { preview } from "vite";
import { PNG } from "pngjs";
import { buildObsPath } from "../../frontend/src/features/obs/core/obsUrl.js";

const scope = { owner: "hxrmtgenter" };
assert.equal(buildObsPath("ww", scope), "/obs/ww?stats=1&engines=1&owner=hxrmtgenter");
const server = await preview({ build, configFile: "frontend/vite.config.js", preview: { host: "127.0.0.1", port: 0 } });
const origin = new URL(server.resolvedUrls.local[0]).origin;
let browser;
try {
  browser = await launchBrowser();
  const page = await browser.newPage();
  const siteAssets = new Set();
  page.on("request", request => {
    if (/\/assets\/(SiteTheme|vendor-astryx|vendor-motion)-/.test(request.url())) siteAssets.add(request.url());
  });
  page.setDefaultTimeout(5000);
  let pulls = { noDoi: 3, noBa: 2 };
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === "/api/characters") return route.fulfill({ json: {
      limited: [{ slug: "sample", name: "Sample", pool: "limited", rarity: 5, equipment: { slug: "gear", name: "Gear" } }],
      standard: [{ slug: "other", name: "Other", pool: "standard", rarity: 5 }],
    } });
    if (url.pathname === "/api/state") return route.fulfill({ json: {
      main: { selected: ["sample", "other"], scores: { ...pulls, win: 5, lose: 1, "eq:gear": 7 } },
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
        assert.equal(siteAssets.size, 0, `Unexpected site dependencies on OBS: ${[...siteAssets]}`);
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
    const compact = buildObsPath(game, scope, { layout: "compact", animate: false });
    pulls = { noDoi: ["zzz", "hsr"].includes(game) ? 3 : 0, noBa: ["gi", "hsr"].includes(game) ? 2 : 0 };
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto(origin + compact);
    const strip = page.locator('[data-layout="compact"]');
    await strip.locator('[data-stat="rate"]').filter({ hasText: "83%" }).waitFor();
    for (const [key, label] of [["noDoi", "DOUBLE"], ["noBa", "TRIPLE"]]) {
      const visible = pulls[key] >= 1;
      assert.equal((await strip.textContent()).includes(label), visible);
      assert.equal(await strip.locator(`[data-stat="${key}"]`).count(), visible ? 1 : 0);
      if (visible) assert.equal(await strip.locator(`[data-stat="${key}"]`).textContent(), String(pulls[key]));
    }
    assert.equal(await strip.locator(".compact-pair .obs-limited").count(), 1);
    assert.equal(await strip.locator('[data-equipment="gear"] .live-value').textContent(), game === "zzz" ? "×7" : "7");
    const row = await strip.locator(".obs-roster-row").evaluateAll(nodes =>
      nodes.map(node => node.getBoundingClientRect().toJSON()));
    assert.equal(row.length, 2);
    // SVG artwork can extend outside its clip, so its bounding box can overlap
    // another row even when the row origins are correctly ordered.
    assert.ok(row[1].top > row[0].top);
    assert.equal(await strip.getAttribute("data-game"), game);
    assert.equal(await strip.locator(".compact-pair").count(), 1);
    const standardValue = game === "gi" ? '[id$="-counter-value"]' : ".live-value";
    assert.equal(await strip.locator(`.obs-standard ${standardValue}`).textContent(), game === "zzz" ? "×0" : "0");
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), "rgba(0, 0, 0, 0)");
    assert.equal(await page.locator("html").getAttribute("data-obs-animate"), "0");
    await page.setViewportSize({ width: 1280, height: 720 });
    const bounds = await strip.locator(".obs-summary").boundingBox();
    assert.ok(bounds && bounds.width > 800 && bounds.height > 65);
    assert.equal(await strip.locator('.obs-stat-strip').count(), 1);
    // Limited-only must keep the same live statistics and equipment, without a standard row.
    await page.goto(origin + buildObsPath(game, scope, { layout: "compact-limited", animate: false }));
    await strip.locator('[data-stat="rate"]').filter({ hasText: "83%" }).waitFor();
    assert.equal(await strip.locator('.obs-stat-strip').count(), 0);
    assert.ok(await strip.locator('.obs-stat-column').count() > 0);
    assert.equal(await strip.locator(".obs-standard").count(), 0);
    assert.equal(await strip.locator(".compact-pair .obs-limited").count(), 1);
    assert.equal(await strip.locator('[data-equipment="gear"] .live-value').textContent(), game === "zzz" ? "×7" : "7");
    assert.equal(await strip.getAttribute("data-roster-count"), "1");
    assert.equal(await strip.locator(".obs-roster-row").count(), 1);
    pulls = { noDoi: 3, noBa: 2 };
    console.log(game, "OK");
  }
  const roster = Array.from({ length: 20 }, (_, i) => ({
    slug: "unit-" + i, name: "Unit " + i, rarity: 5, pool: i < 12 ? "limited" : "standard",
    equipment: i < 12 ? { slug: "gear-" + i, name: "Gear " + i } : null,
  }));
  await page.route("**/api/characters?*", route => route.fulfill({ json: {
    limited: roster.slice(0, 12), standard: roster.slice(12),
  } }));
  await page.route("**/api/state", route => route.fulfill({ json: {
    main: { selected: roster.map(item => item.slug), scores: pulls },
  } }));
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(origin + buildObsPath("zzz", scope, { layout: "compact" }));
  await page.locator(".obs-standard").first().waitFor();
  const rows = await page.locator(".obs-roster-row").evaluateAll(nodes => nodes.map(node => {
    if (!(node instanceof SVGGraphicsElement)) throw new Error("OBS roster row is not an SVG graphics element");
    const matrix = node.getScreenCTM();
    if (!matrix) throw new Error("OBS roster row has no screen transformation matrix");
    return { count: node.children.length, x: matrix.e, y: matrix.f };
  }));
  assert.deepEqual(rows.map(row => row.count), [4, 4, 4, 8]);
  assert.equal(await page.locator(".compact-pair [data-equipment]").count(), 12);
  rows.forEach(({ x, y }, i) => {
    assert.ok(x >= 0 && x <= 1920 && y >= 0 && y <= 1080, `row ${i}: ${x}, ${y}`);
    assert.ok(!i || y > rows[i-1].y);
  });
  // getBoundingClientRect() includes artwork outside SVG clip paths. Check the
  // composited pixels at the viewport edge instead, where clipping would show.
  const screenshot = PNG.sync.read(await page.screenshot({ omitBackground: true }));
  const alpha = (x, y) => screenshot.data[(y * screenshot.width + x) * 4 + 3];
  for (let x = 0; x < screenshot.width; x++) assert.equal(alpha(x, 0) | alpha(x, screenshot.height - 1), 0, `paint at horizontal edge: ${x}`);
  for (let y = 0; y < screenshot.height; y++) assert.equal(alpha(0, y) | alpha(screenshot.width - 1, y), 0, `paint at vertical edge: ${y}`);
  await page.unroute("**/api/characters?*");
  await page.unroute("**/api/state");
  await page.setViewportSize({ width: 1280, height: 720 });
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
  const compactPath = buildObsPath("ww", scope, { layout: "compact" });
  const chooser = page.getByRole("dialog", { name: "Chọn overlay OBS" });
  await chooser.getByRole("button", { name: /Gọn · Trong suốt/ }).click();
  assert.equal(await page.evaluate(() => /** @type {Window & {copiedUrl?: string}} */ (window).copiedUrl), origin + compactPath);
  await page.locator(".cc-home-secondary-actions > summary").click();
  const links = page.locator(".cc-home-admin-menu a");
  assert.deepEqual(await links.evaluateAll(nodes => nodes.map(node => node.getAttribute("href"))), [
    compactPath,
    buildObsPath("ww", scope, { layout: "compact-limited" }),
    buildObsPath("ww", scope, { layout: "compact-columns" }),
  ]);
  await page.goto(origin + "/?lang=en");
  assert.equal(await page.locator(".cc-home-admin-menu a").first().getAttribute("href"), compactPath);
  console.log("Dashboard OK");
} finally {
  await browser?.close();
  await server.close();
}
