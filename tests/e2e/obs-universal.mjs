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
  let wins = 5, losses = 1, interrupted = false;
  let pulls = { noDoi: 3, noBa: 2 };
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === "/api/characters") return route.fulfill({ json: {
      limited: [{ slug: "sample", name: "Sample", pool: "limited", rarity: 5, equipment: { slug: "gear", name: "Gear" } }],
      standard: [{ slug: "other", name: "Other", pool: "standard", rarity: 5 }],
    } });
    if (url.pathname === "/api/state") return route.fulfill({ json: interrupted ? {} : {
      main: { selected: ["sample", "other"], scores: { ...pulls, win: wins, lose: losses, "eq:gear": 7 } },
    } });
    if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {} });
    return route.continue();
  });
  await page.goto(origin + buildObsPath("ww", scope));
  await page.locator(".obs-page").waitFor();
  assert.equal(await page.locator("html").evaluate(el => getComputedStyle(el).backgroundColor), "rgb(16, 21, 31)");
  await page.addInitScript(() => { Object.assign(window, { obsstudio: {} }); });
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
  // Drive the production polling path without waiting on a remote SSE server.
  await page.addInitScript(() => {
    class MockStream extends EventTarget {
      constructor() {
        super();
        window.addEventListener("qa-change", () => this.dispatchEvent(new Event("changed")));
      }
      close() {}
    }
    Object.assign(window, { EventSource: MockStream });
  });
  const refresh = () => page.evaluate(() => { window.dispatchEvent(new Event("qa-change")); });
  const widget = page.locator("svg.obs-widget");
  const luck = widget.locator(".obs-luck");
  for (const game of ["gi", "hsr", "zzz", "ww"]) {
    wins = 70;
    losses = 30;
    await page.goto(origin + buildObsPath(game, scope, {layout:"compact-columns", animate:true}));
    const rate = widget.locator('[data-stat="rate"]');
    await rate.filter({hasText:"70%"}).waitFor();
    assert.equal(await luck.isVisible(), false);
    await widget.evaluate(node => {
      node.addEventListener("animationstart", event => {
        if (event instanceof AnimationEvent && event.animationName.startsWith("luck-")) {
          node.setAttribute("data-starts", String(Number(node.getAttribute("data-starts")) + 1));
        }
      });
    });
    for (const next of [71, 72, 70]) {
      wins = next;
      losses = 100-next;
      await refresh();
      await rate.filter({hasText:next+"%"}).waitFor();
      await luck.waitFor({state:next>70?"visible":"hidden"});
      if (next===71) {
        interrupted = true;
        await refresh();
        await page.locator('[data-connection-state="stale"]').waitFor();
        assert.equal(await luck.isVisible(), true);
        interrupted = false;
      }
    }
    assert.equal(await widget.getAttribute("data-starts"), "1");
    wins = 71;
    losses = 29;
    await page.reload();
    await luck.waitFor();
    wins = losses = 0;
    await refresh();
    await luck.waitFor({state:"hidden"});
    assert.equal(await rate.textContent(), "—");
    console.log(game, "High Luck OK");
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
  let added = false;
  await page.route("**/api/characters?*", route => route.fulfill({ json: {
    limited: (added ? ["first", "second"] : ["first"]).map(slug => ({ slug, name: slug, pool: "limited" })),
    standard: [],
  } }));
  await page.route("**/api/state", route => route.fulfill({ json: {
    main: { selected: added ? ["first", "second"] : ["first"], scores: { win: 1 }, poolRevision: added ? 2 : 1 },
  } }));
  await page.goto(origin + "/obs/zzz?owner=demo&animate=0");
  await page.locator('[data-roster-count="1"]').waitFor();
  added = true;
  await page.locator('[data-roster-count="2"]').waitFor({ timeout: 10000 });
  await page.unroute("**/api/characters?*");
  await page.unroute("**/api/state");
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
  await page.getByRole("button",{name:"OBS Overlay"}).click();
  const chooser=page.getByRole("dialog",{name:/OBS Studio/});
  await chooser.locator(".studio-stage svg.obs-widget").waitFor();
  for (const width of [390,1280]){
    await page.setViewportSize({width,height:850});
    assert.ok(await chooser.evaluate(el=>el.scrollWidth<=el.clientWidth+2));
    await page.waitForTimeout(200);
    if(process.env.STUDIO_QA)await page.screenshot({path:process.env.STUDIO_QA+"-"+width+".png"});
    const sizes=await chooser.evaluate(el=>Array.from(el.querySelectorAll(".studio-columns,.studio-stage,.studio-primary")).map(e=>[e.clientWidth,e.clientHeight,e.scrollWidth,e.scrollHeight]));
    console.log("Studio",width,sizes);
    assert.ok(sizes[0][2]<=sizes[0][0]+2);
    assert.ok(sizes[1][1]>100);
    assert.ok(sizes[2][1]>20);
  }
  const sizeSlider=chooser.locator('input[type=range]').first();
  const advanced=chooser.locator(".studio-settings summary");
  assert.equal(await sizeSlider.isVisible(),false);
  await advanced.focus();
  await page.keyboard.press("Enter");
  for(let step=0;step<8;step++){
    if(await sizeSlider.evaluate(el=>el===document.activeElement))break;
    await page.keyboard.press("Tab");
  }
  assert.ok(await sizeSlider.evaluate(el=>el===document.activeElement));
  await chooser.locator(".studio-primary").click();
  const url=await chooser.locator("input[readonly]").inputValue();
  assert.equal(await page.evaluate(()=>Reflect.get(window,"copiedUrl")),url);
  assert.equal(new URL(url).searchParams.get("owner"),scope.owner);
  assert.ok(!url.includes("mock"));
  await chooser.locator(".studio-sim").waitFor();
  await chooser.getByRole("button",{name:"X2"}).click();
  assert.equal(await chooser.locator("input[readonly]").inputValue(),url);
  await chooser.locator(".studio-tools button").nth(1).click();
  const menu=chooser.locator(".studio-list button");
  await menu.last().click();
  const content=chooser.locator(".studio-settings details").first();
  assert.equal(await content.evaluate(el=>el.hasAttribute("open")),true);
  const toggles=content.locator("input[type=checkbox]");
  await toggles.nth(0).uncheck();
  await toggles.nth(1).uncheck();
  assert.ok(await chooser.locator(".studio-primary").isDisabled());
  await toggles.nth(1).check();
  await toggles.nth(0).check();
  await menu.first().click();
  await toggles.first().uncheck();
  assert.equal(await chooser.locator(".studio-stage [data-stat=win]").count(),0);
  await toggles.first().check();
  await chooser.locator(".studio-header button").first().click();
  await menu.last().click();
  await sizeSlider.press("Home");
  assert.equal(new URL(await chooser.locator("input[readonly]").inputValue()).searchParams.get("scale"),"40");
  await chooser.locator(".studio-header button").nth(1).click();
  await chooser.locator(".studio-header button").first().click();
  assert.equal(await menu.last().getAttribute("aria-pressed"),"true");
  await chooser.locator(".studio-header button").nth(1).click();
  assert.equal(await chooser.locator(".studio-list button").count(),6);
  await page.keyboard.press("Escape");
  await page.getByRole("button",{name:"OBS Overlay"}).click();
  assert.equal(await chooser.locator(".studio-list button").count(),6);
  let attempts = 0;
  await page.route("**/api/auth/session", route => ++attempts <= 2
    ? route.fulfill({ status: 503, json: {} }) : route.fulfill({ json: { user } }));
  await page.goto(origin);
  await page.locator(".cc-home-shell").waitFor({ timeout: 12000 });
  assert.equal(attempts, 3);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.authUser).token), "mock");
  await page.route("**/api/auth/session", route => route.fulfill({ status: 401, json: {} }));
  await page.goto(origin);
  await page.locator("a.landing-login").waitFor();
  assert.equal(await page.locator(".cc-home-shell").count(), 0);
  assert.equal(await page.evaluate(() => localStorage.getItem("authUser")), null);
  await page.goto(origin + "/account");
  await page.waitForURL(origin + "/login");
  console.log("Dashboard OK");
} finally {
  await browser?.close();
  await server.close();
}
