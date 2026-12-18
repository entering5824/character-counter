import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createServer } from "vite";
import { PNG } from "pngjs";
import { launchBrowser, output } from "../support/browser.mjs";
import { buildObsPath } from "../../frontend/src/features/obs/obsUrl.js";

const target = join(output, "hydro-character-card");
const background = "#171d28";
const threshold = 2;
const width = 543, height = 724, dpr = 2;
const source = "/src/features/obs/hydro-character-vector-v13.svg";
const path = "/hydro-card-test";
let html;
const server = await (await createServer({
  configFile: "frontend/vite.config.js",
  server: { host: "127.0.0.1", port: 15175, hmr: false },
  plugins: [{
    name: "hydro-card-test",
    configureServer({ middlewares }) {
      middlewares.use((request, response, next) => {
        if (request.url !== path) return next();
        response.setHeader("Content-Type", "text/html");
        response.end(html);
      });
    },
  }],
})).listen();
const origin = new URL(server.resolvedUrls.local[0]).origin;
let browser;

// Windowed luminance SSIM (8×8 box windows with population moments, L = 255).
function compare(reference, actual) {
  const a = PNG.sync.read(reference);
  const b = PNG.sync.read(actual);
  assert.deepEqual([b.width, b.height], [a.width, a.height]);
  const heatmap = new PNG({ width: a.width, height: a.height });
  const luminance = (data, i) => .2126 * data[i] + .7152 * data[i+1] + .0722 * data[i+2];
  const pixels = a.width * a.height;
  let rgbError = 0, mismatch = 0, ssim = 0, windows = 0;
  for (let top = 0; top < a.height; top += 8) {
    for (let left = 0; left < a.width; left += 8) {
      let ax = 0, bx = 0, aa = 0, bb = 0, ab = 0, n = 0;
      for (let y = top; y < Math.min(top+8, a.height); y++) {
        for (let x = left; x < Math.min(left+8, a.width); x++) {
          const i = (y*a.width+x)*4;
          const r = Math.abs(a.data[i]-b.data[i]);
          const g = Math.abs(a.data[i+1]-b.data[i+1]);
          const blue = Math.abs(a.data[i+2]-b.data[i+2]);
          const delta = Math.max(r, g, blue);
          rgbError += r+g+blue;
          mismatch += Number(delta > threshold);
          heatmap.data[i] = Math.min(255, delta*8);
          heatmap.data[i+1] = Math.min(255, delta*2);
          heatmap.data[i+3] = 255;
          const u = luminance(a.data, i), v = luminance(b.data, i);
          ax += u; bx += v; aa += u*u; bb += v*v; ab += u*v; n++;
        }
      }
      const u = ax/n, v = bx/n, c1 = 6.5025, c2 = 58.5225;
      ssim += ((2*u*v+c1)*(2*(ab/n-u*v)+c2))
        / ((u*u+v*v+c1)*(aa/n-u*u+bb/n-v*v+c2));
      windows++;
    }
  }
  return { ssim: ssim/windows, maeRGB: rgbError/(pixels*3),
    mismatchPixels: mismatch, mismatchPercent: 100*mismatch/pixels,
    pixels, heatmap: PNG.sync.write(heatmap) };
}

try {
  await mkdir(target, { recursive: true });
  browser = await launchBrowser();
  const page = await browser.newPage({ viewport: { width: 2*width+40, height: height+32 }, deviceScaleFactor: dpr });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  html = await server.transformIndexHtml(path, `<!doctype html>
    <html><head><title>Hydro card parity</title><style>
      body { margin: 0; background: ${background}; }
      main > div { position: absolute; left: 8px; top: 8px; }
      #candidate:not([hidden]) { display: flex; gap: 16px; }
      img, svg { display: block; }
    </style></head><body><main>
      <div id="reference"></div>
      <div id="candidate" hidden></div>
    </main><script type="module">
      import React from "react";
      import ReactDOM from "react-dom/client";
      import Card from "/src/features/obs/HydroCharacterCard.jsx";
      const root = ReactDOM.createRoot(document.querySelector("#candidate"));
      const size = {width: ${width}, height: ${height}};
      root.render(React.createElement(Card, size));
      window.renderHydroCharacters = count => root.render([
        React.createElement(Card, { ...size, key: "furina", count, item: {slug: "furina", name: "Furina"} }),
        React.createElement(Card, { ...size, key: "mona", count: 7, item: {slug: "mona", name: "Mona"} }),
      ]);
    </script></body></html>`);
  await page.goto(origin + path);
  assert.equal(await page.title(), "Hydro card parity");
  await page.locator("#reference").evaluate(async (container, { source, width, height }) => {
    const response = await fetch(source);
    if (!response.ok) throw new Error("Could not load the original SVG");
    const svg = new DOMParser().parseFromString(await response.text(), "image/svg+xml").documentElement;
    if (svg.localName !== "svg") throw new Error("Invalid source SVG");
    svg.style.width = width + "px";
    svg.style.height = height + "px";
    container.append(svg);
  }, { source, width, height });
  await page.locator("#candidate svg").waitFor({ state: "attached" });
  const originalAndReact = await page.locator("main").evaluate(main => {
    const original = main.querySelector("#reference svg");
    const candidate = main.querySelector("#candidate svg");
    const prefix = candidate.querySelector('[id$="-artwork"]').id.slice(0, -"artwork".length);
    const serialize = node => [...node.children].map(child => [
      child.localName,
      [...child.attributes].map(attr => [attr.name, attr.value.replaceAll(prefix, "")]),
      child.localName === "text" ? child.textContent : serialize(child),
    ]);
    return [original, candidate].map(svg => [svg.getAttribute("viewBox"), serialize(svg)]);
  });
  assert.deepEqual(originalAndReact[0], originalAndReact[1]);
  await page.evaluate(() => document.fonts.ready);
  const reference = await page.locator("#reference svg").screenshot({ path: join(target, "original.png") });
  await page.evaluate(() => {
    document.querySelector("#reference").remove();
    document.querySelector("#candidate").removeAttribute("hidden");
  });
  const actual = await page.locator("#candidate svg").screenshot({ path: join(target, "react.png") });
  const { heatmap, ...metrics } = compare(reference, actual);
  await writeFile(join(target, "difference-heatmap.png"), heatmap);
  const report = { browser: browser.version(), width, height, dpr, background, threshold, ...metrics };
  await writeFile(join(target, "metrics.json"), JSON.stringify(report, null, 2) + "\n");
  console.log(report);
  assert.deepEqual(errors, []);
  assert.ok(metrics.ssim >= .995 && metrics.mismatchPercent <= .5, "Hydro card diverges from the source");

  const renderCharacters = count => page.evaluate(value => Reflect.get(window, "renderHydroCharacters")(value), count);
  await renderCharacters(2);
  const cards = page.locator("[data-hydro-character-card]");
  await cards.nth(1).locator("image").waitFor();
  await cards.first().locator("image").waitFor();
  const inspectCards = () => cards.evaluateAll(async roots => {
    const ids = roots.flatMap(root => [...root.querySelectorAll("[id]")].map(node => node.id));
    return {
      uniqueIds: new Set(ids).size === ids.length,
      cards: await Promise.all(roots.map(async element => {
        assertSvg(element);
        const root = element;
        const art = root.querySelector('[id$="-artwork"]');
        const image = art.querySelector("image");
        const loaded = new Image();
        loaded.src = image.href.baseVal;
        await loaded.decode();
        const clip = root.getElementById(art.getAttribute("clip-path").slice(5, -1)).firstElementChild;
        const badge = root.querySelector('[id$="-counter"]');
        const references = [...root.querySelectorAll("*")].flatMap(node => [...node.attributes]
          .flatMap(attr => [...attr.value.matchAll(/url\(#([^)]+)\)/g)].map(match => match[1])));
        return {
          art: image.getAttribute("aria-label"),
          svgImage: image.namespaceURI === root.namespaceURI,
          clip: clip.getAttribute("d"),
          refsAreLocal: references.every(id => root.getElementById(id)),
          badgeGeometry: [badge.getAttribute("transform"), ...[...badge.children]
            .filter(node => node.localName !== "text")
            .map(node => [...node.attributes].map(attr => [attr.name, attr.value]))],
          count: badge.querySelector("text").textContent,
        };
      })),
    };
    /** @param {Element} element @returns {asserts element is SVGSVGElement} */
    function assertSvg(element) {
      if (!(element instanceof SVGSVGElement)) throw new Error("Expected a card SVG");
    }
  });
  const dynamic = await inspectCards();
  assert.ok(dynamic.uniqueIds);
  assert.deepEqual(dynamic.cards.map(card => [card.art, card.count]), [["Furina", "2"], ["Mona", "7"]]);
  assert.ok(dynamic.cards.every(card => card.svgImage && card.refsAreLocal &&
    card.clip === "M150 125 H850 Q870 125 870 145 V1120 Q870 1140 850 1140 H150 Q130 1140 130 1120 V145 Q130 125 150 125Z"));
  const clipping = await cards.first().evaluate(root => {
    const art = root.querySelector('[id$="-artwork"]');
    if (!(art instanceof SVGGElement)) throw new Error("Expected the artwork group");
    const rect = document.createElementNS(root.namespaceURI, "rect");
    rect.setAttribute("width", "1000");
    rect.setAttribute("height", "1333");
    art.append(rect);
    const hit = (x, y) => {
      const point = new DOMPoint(x, y).matrixTransform(art.getScreenCTM());
      return document.elementFromPoint(point.x, point.y) === rect;
    };
    const result = [hit(500, 450), hit(130.5, 125.5), hit(129, 450)];
    rect.remove();
    return result;
  });
  assert.deepEqual(clipping, [true, false, false]);
  await renderCharacters(38);
  await cards.first().locator('text[id$="-counter-value"]').filter({ hasText: "38" }).waitFor();
  const updated = await inspectCards();
  assert.deepEqual(updated.cards.map(card => card.count), ["38", "7"]);
  assert.deepEqual(updated.cards.map(card => card.badgeGeometry), dynamic.cards.map(card => card.badgeGeometry));
  await page.locator("#candidate").screenshot({ path: join(target, "artwork.png") });
  assert.deepEqual(errors, []);
  await renderCharacters(99999);
  const maxCounter = cards.first().locator('text[id$="-counter-value"]').filter({ hasText: "99999" });
  await maxCounter.waitFor();
  const maxCounterMetrics = await maxCounter.evaluate(text => {
    const badgeOutline = text.parentElement.firstElementChild;
    if (!(text instanceof SVGTextElement) || !(badgeOutline instanceof SVGPathElement)) {
      throw new Error("Expected source counter geometry");
    }
    return { text: text.textContent, textWidth: text.getBBox().width,
      badgeWidth: badgeOutline.getBBox().width };
  });
  assert.ok(maxCounterMetrics.textWidth <= 189, "Five digits must fit inside the thinner badge rim");
  await renderCharacters(2);
  const resetCounter = cards.first().locator('text[id$="-counter-value"]').filter({ hasText: /^2$/ });
  await resetCounter.waitFor();
  assert.equal(await resetCounter.getAttribute("textLength"), null);

  const limited = [
    { slug: "furina", name: "Furina", equipment: { slug: "splendor-of-tranquil-waters", name: "Splendor of Tranquil Waters" } },
    { slug: "arlecchino", name: "Arlecchino", equipment: { slug: "crimson-moons-semblance", name: "Crimson Moon's Semblance" } },
  ].map(item => ({ ...item, pool: "limited", rarity: 5 }));
  const standard = [
    { slug: "jean", name: "Jean", pool: "standard", rarity: 5 },
    { slug: "diluc", name: "Diluc", pool: "standard", rarity: 5 },
  ];
  let roster = limited;
  const compactScores = { furina: 38, arlecchino: 7, jean: 3, win: 100, lose: 99999, "eq:splendor-of-tranquil-waters": 4 };
  await page.route("**/api/characters?*", route => route.fulfill({ json: { limited: roster, standard } }));
  await page.route("**/api/state", route => route.fulfill({ json: { main: {
    selected: [...roster, ...standard].map(item => item.slug),
    scores: compactScores,
  } } }));
  let pathsByTier;
  for (const [layout, viewport] of Object.entries({
    broadcast: { width: 1280, height: 480 },
    compact: { width: 1060, height: 340 },
    "compact-limited": { width: 1060, height: 340 },
    "compact-columns": { width: 420, height: 620 },
    "broadcast-dense": { width: 1280, height: 560 },
  })) {
    if (layout === "broadcast-dense") roster = [...limited, { slug: "mona", name: "Mona", rarity: 5, pool: "limited", equipment: null }];
    await page.setViewportSize(viewport);
    const overlayPath = buildObsPath("gi", { owner: "visual-fixture" }, { layout, animate: false });
    await page.goto(origin + overlayPath);
    const widget = page.locator('.obs-widget[data-connection-state="live"]');
    await widget.waitFor();
    const rendered = widget.locator('[data-hydro-character-card="limited"]');
    assert.equal(await rendered.count(), roster.length);
    const expected = roster.length === 3 ? ["0", "38", "7"] : ["38", "7"];
    assert.deepEqual((await rendered.locator('text[id$="-counter-value"]').allTextContents()).sort(), expected);
    assert.equal(await rendered.locator("image").count(), roster.length);
    const weapons = widget.locator('[data-hydro-character-card="weapon"]');
    const regular = widget.locator('[data-hydro-character-card="standard"]');
    assert.equal(await weapons.count(), 2);
    assert.equal(await weapons.locator("image").count(), 2);
    const weaponBadges = widget.locator("[data-gi-weapon-badge]");
    if (layout.startsWith("compact")) {
      assert.deepEqual((await weaponBadges.locator(".live-value").allTextContents()).sort(), ["0", "4"]);
      assert.equal(await weaponBadges.locator("circle").count(), 0);
      assert.ok((await weaponBadges.first().boundingBox()).width <
        (await rendered.first().locator('[id$="-counter"]').boundingBox()).width);
      const badgePositions = await widget.evaluate(svg => {
        if (!(svg instanceof SVGSVGElement)) throw new Error("Expected the overlay SVG");
        const view = svg.viewBox.baseVal;
        const matrix = svg.getScreenCTM().inverse();
        return [...svg.querySelectorAll('[id$="-counter"], [data-gi-weapon-badge]')].map(node => {
          const bounds = node.getBoundingClientRect();
          const topLeft = new DOMPoint(bounds.left, bounds.top).matrixTransform(matrix);
          const bottomRight = new DOMPoint(bounds.right, bounds.bottom).matrixTransform(matrix);
          return { left: topLeft.x, top: topLeft.y, right: view.width-bottomRight.x, bottom: view.height-bottomRight.y };
        });
      });
      assert.ok(badgePositions.every(bounds => Object.values(bounds).every(value => value >= 0)), `${layout} clips a badge`);
    } else {
      assert.equal(await weaponBadges.count(), 0);
      assert.deepEqual((await widget.locator("[data-gi-weapon-score] .live-value").allTextContents()).sort(), ["0", "4"]);
      assert.equal(await widget.getByText(/^(SCORE|WEAPON)$/).count(), 0);
    }
    if (layout === "compact-columns") {
      const outline = rendered.first().locator('[id$="-counter"] > path').first();
      assert.equal(await outline.evaluate(node => getComputedStyle(node).vectorEffect), "none");
      const counters = await widget.locator('[data-stat="win"], [data-stat="lose"]').evaluateAll(async nodes => {
        await document.fonts.ready;
        return nodes.map(node => ({ text: node.textContent, width: node instanceof SVGTextElement ? node.getComputedTextLength() : Infinity,
          squashed: node.hasAttribute("textLength") || node.hasAttribute("lengthAdjust") }));
      });
      assert.deepEqual(counters.map(counter => counter.text), ["100", "99999"]);
      assert.ok(counters.every(counter => !counter.squashed && counter.width <= 50.5));
    }
    const standardVisible = layout !== "compact-limited" && layout !== "compact-columns";
    assert.equal(await regular.count(), standardVisible ? 2 : 0);
    assert.equal(await widget.locator("[data-gi-standard-badge]").count(), standardVisible ? 2 : 0);
    assert.equal(await regular.locator("image").count(), standardVisible ? 2 : 0);
    if (standardVisible) {
      assert.deepEqual((await widget.locator(".obs-standard .live-value").allTextContents()).sort(), ["×0", "×3"]);
      pathsByTier = {
        limited: await rendered.first().locator("path").count(),
        weapon: await weapons.first().locator("path").count(),
        standard: await regular.first().locator("path").count(),
      };
      assert.equal(await rendered.first().getAttribute("viewBox"), "0 0 1000 1333");
      assert.equal(await regular.first().getAttribute("viewBox"), "0 0 1000 1333");
      assert.equal(await weapons.first().getAttribute("viewBox"), "0 0 1000 1333");
    }
    await widget.evaluate(async svg => {
      await document.fonts.ready;
      const label = svg.querySelector('[data-gi-stat-panel] [data-obs-role="stat-label"]');
      const value = svg.querySelector('[data-gi-stat-panel] [data-stat="win"]');
      if (getComputedStyle(label).fontWeight !== "400" || getComputedStyle(value).fontWeight !== "700") {
        throw new Error("GI labels and counters must have distinct weights");
      }
      const cards = [...svg.querySelectorAll("[data-hydro-character-card]")];
      const ids = cards.flatMap(card => [...card.querySelectorAll("[id]")].map(node => node.id));
      if (ids.length !== new Set(ids).size) throw new Error("Duplicate Hydro SVG IDs");
      await Promise.all([...svg.querySelectorAll("image")].map(node => {
        const image = new Image();
        image.src = node.href.baseVal;
        return image.decode();
      }));
    });
    await page.screenshot({ path: join(target, `overlay-${layout}.png`), omitBackground: true });
  }
  assert.deepEqual(errors, []);

  roster = limited;
  await page.setViewportSize({width: 920, height: 440});
  for (const [animate, reducedMotion, ambient, countMotion] of /** @type {const} */ ([
    [true, "no-preference", "gi-celestial-shimmer", 460],
    ["light", "no-preference", "none", 200],
    [false, "no-preference", "none", null],
    [true, "reduce", "none", null],
  ])) {
    await page.emulateMedia({reducedMotion});
    await page.goto(origin + buildObsPath("gi", {owner: "visual-fixture"}, {layout: "compact", animate}));
    const compact = page.locator('.obs-widget[data-connection-state="live"]');
    await compact.waitFor();
    const targets = compact.locator([
      '[data-stat="win"]',
      '[data-hydro-character-card="limited"]:has(image[aria-label="Furina"]) [id$="-counter-value"]',
      '[data-gi-weapon-badge] text',
      '[data-gi-standard="owned"] [data-gi-standard-badge] text',
    ].join(","));
    assert.ok(await compact.locator("[data-gi-celestial-mark]").count() >= 7);
    assert.equal(await compact.locator("[data-gi-celestial-mark]").first()
      .evaluate(node => getComputedStyle(node).animationName), ambient);
    await page.evaluate(() => {
      const animateElement = Element.prototype.animate;
      Element.prototype.animate = function (frames, timing) {
        if (this.localName === "text") this.setAttribute("data-test-motion-duration", String(timing.duration));
        return animateElement.call(this, frames, timing);
      };
    });
    compactScores.win++;
    compactScores.furina++;
    compactScores.jean++;
    compactScores["eq:splendor-of-tranquil-waters"]++;
    const win = targets.and(compact.locator('[data-stat="win"]'));
    await win.filter({hasText: new RegExp(`^${compactScores.win}$`)}).waitFor({timeout: 8000});
    const durations = await targets.evaluateAll(nodes => nodes.map(node => node.getAttribute("data-test-motion-duration")));
    assert.equal(durations.filter(duration => duration === String(countMotion)).length, countMotion ? 4 : 0);
    if (!countMotion) assert.ok(durations.every(duration => duration === null));
  }

  const fullStandard = [...standard, ...["keqing", "mona", "qiqi", "tighnari", "dehya", "sample"]
    .map(slug => ({ slug, name: slug, pool: "standard", rarity: 5 }))];
  await page.route("**/api/characters?*", route => route.fulfill({ json: { limited: roster, standard: fullStandard } }));
  const fullScores = { noDoi: 1, win: 0, lose: 0, furina: 0, arlecchino: 0, jean: 0 };
  await page.route("**/api/state", route => route.fulfill({ json: { main: {
    selected: [...roster, ...fullStandard].map(item => item.slug), scores: fullScores,
  } } }));
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(origin + buildObsPath("gi", { owner: "visual-fixture" }, { animate: true }));
  const full = page.locator("[data-gi-broadcast]");
  const score = full.locator("[data-gi-score] .live-value").first();
  await score.filter({ hasText: /^0$/ }).waitFor();
  assert.equal(await full.locator('[data-gi-standard="empty"]').count(), 8);
  assert.equal(await full.locator('[data-stat="rate"]').textContent(), "—");
  assert.equal(await full.locator("[data-outcome-symbol]").count(), 2);
  assert.equal(await full.locator('[data-pull="noDoi"]').textContent(), "DOUBLE1");
  assert.equal(await full.locator('[data-pull="noDoi"] path').count(), 2);
  assert.equal(await full.locator('[id$="-counter"]').first().isVisible(), false);
  await full.evaluate(async svg => {
    await document.fonts.ready;
    await Promise.all([...svg.querySelectorAll("image")].map(node => {
      const image = new Image();
      image.src = node.href.baseVal;
      return image.decode();
    }));
    await Promise.all(svg.getAnimations({ subtree: true }).filter(animation => {
      const timing = animation.effect?.getTiming();
      return timing?.iterations !== Infinity;
    }).map(animation => animation.finished));
  });
  await page.screenshot({ path: join(target, "obs-full-empty-1080p.png"), omitBackground: true, scale: "css" });
  assert.equal(await full.locator(".cc-pulse").count(), 0);
  await page.evaluate(() => {
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      if (this.matches("[data-gi-score] text")) this.setAttribute("data-test-animated-value", this.textContent);
      return animate.apply(this, args);
    };
  });
  Object.assign(fullScores, { win: 1, lose: 1, furina: 12, jean: 2 });
  const pulse = full.locator(".obs-limited .cc-pulse").first();
  await pulse.waitFor({ timeout: 8000 });
  assert.equal(await score.textContent(), "12");
  assert.equal(await score.locator("..").getAttribute("data-test-animated-value"), "12");
  await pulse.waitFor({ state: "detached" });
  assert.equal(await full.locator('[data-gi-standard="owned"]').count(), 1);
  assert.equal(await full.locator('[data-gi-standard="empty"]').count(), 7);
  assert.equal(await full.locator('[data-stat="rate"]').textContent(), "50%");
  await page.screenshot({ path: join(target, "obs-full-active-1080p.png"), omitBackground: true, scale: "css" });
  await page.emulateMedia({ reducedMotion: "reduce" });
  fullScores.furina = 13;
  await score.filter({ hasText: /^13$/ }).waitFor({ timeout: 8000 });
  assert.equal(await full.locator(".cc-pulse").count(), 0);
  assert.equal(await score.locator("..").getAttribute("data-test-animated-value"), "12");
  assert.deepEqual(errors, []);

  await writeFile(join(target, "metrics.json"),
    JSON.stringify({ ...report, pathsByTier, maxCounter: maxCounterMetrics }, null, 2) + "\n");
} finally {
  await browser?.close();
  await server.close();
}
