import { test, expect } from "@playwright/test";
import { landingCatalog } from "./landingCatalog.mjs";
import { presets, modules, hasStandard } from "../../frontend/src/features/obs/core/studio.js";

function fixture(game) {
  const catalog = landingCatalog(game);
  const scores = { win: 24, lose: 16, noDoi: 4, "custom:q:X3": 2 };
  const items = [...catalog.limited, ...catalog.standard];
  items.forEach((it, i) => {
    it.name = it.slug.split("-").map(s => s[0].toUpperCase() + s.slice(1)).join(" ");
    it.pool = i < 2 ? "limited" : "standard";
    it.rarity = 5;
    scores[it.slug] = [12,12,4,3,5,2,2][i];
    if (it.equipment) {
      it.equipment.name = it.equipment.slug;
      scores["eq:" + it.equipment.slug] = i + 3;
    }
  });
  return { catalog, main: { revision: 1, selected: items.map(i => i.slug), scores } };
}

async function geometry(widget) {
  return widget.evaluate(svg => ({
    bounds: svg.getAttribute("viewBox"),
    parts: Array.from(svg.querySelectorAll("[data-card-key], [data-stat], [data-equipment], .obs-summary, .obs-luck"), part => {
      const m = (/** @type {SVGSVGElement} */ (svg)).getScreenCTM().inverse().multiply((/** @type {SVGGraphicsElement} */ (part)).getScreenCTM());
      return [part.getAttribute("data-card-key") || part.getAttribute("data-stat") || part.getAttribute("data-equipment") || part.getAttribute("class"),
        ...[m.a,m.d,m.e,m.f].map(x => Math.round(x * 100) / 100)];
    }),
  }));
}

for (const game of ["gi","hsr","zzz","ww"]) {
  test("Studio V3 preview and source " + game, async ({ page, context, baseURL }) => {
    test.setTimeout(120000);
    const user = { id:"sample", username:"sample", role:"user" };
    const { catalog, main } = fixture(game);
    await context.route("**/*", route => {
      const url = new URL(route.request().url());
      if (url.origin !== baseURL) return route.abort();
      const data = { "/api/auth/session": { user }, "/api/characters": catalog,
        "/api/state": { authenticated:true, main } };
      if (url.pathname.startsWith("/api/")) return route.fulfill({ json:data[url.pathname] || {} });
      return route.continue();
    });
    await page.addInitScript(({ user, game }) => {
      localStorage.setItem("authUser",JSON.stringify({ ...user, token:"fixture" }));
      localStorage.setItem("selectedGame",game);
      localStorage.setItem("obs-layout-choice:v1:sample","seen");
    }, { user, game });
    await page.setViewportSize({ width:1366, height:900 });
    await page.emulateMedia({ reducedMotion:"reduce" });
    await page.goto("/?lang=vi");
    await page.locator('.cc-home-dashboard-grid[aria-busy="false"]').waitFor();
    await page.getByRole("button",{ name:/OBS Overlay/i }).first().click();
    const panel = page.locator(".studio-panel");
    const menu = panel.locator(".studio-list button");
    const link = panel.locator("input[readonly]");
    const source = await context.newPage();
    await source.addInitScript(() => Reflect.set(window, "obsstudio", {}));
    await source.emulateMedia({ reducedMotion:"reduce" });
    await source.setViewportSize({ width:1920, height:1080 });
    for (const group of [presets, modules]) {
      const preset = group === presets;
      await panel.locator(".studio-header button").nth(preset ? 0 : 1).click();
      await expect(menu).toHaveCount(preset ? 7 : 6);
      for (const [i, mode] of group.entries()) {
        await menu.nth(i).click();
        if (mode === "effects") {
          main.scores.win = 56;
          await page.reload();
          await page.locator('.cc-home-dashboard-grid[aria-busy="false"]').waitFor();
          await page.getByRole("button",{ name:/OBS Overlay/i }).first().click();
        }
        const selector = '.studio-source > svg[data-layout="'+mode+'"]';
        const preview = panel.locator(selector);
        await preview.waitFor();
        const url = await link.inputValue();
        await source.goto(url);
        const widget = source.locator(selector);
        await widget.waitFor();
        await source.evaluate(() => document.fonts.ready);
        const actual = await geometry(widget);
        expect(await geometry(preview), game+" "+mode).toEqual(actual);
        const dimensions = actual.bounds.split(" ").slice(2).map(Number);
        const size = Number(new URL(url).searchParams.get("scale") || 100);
        await expect(panel.locator(".studio-footer b")).toContainText(dimensions.map(n => Math.ceil(n*size/100)).join(" × "));
        await expect(widget.locator("[data-card-key] > text")).toHaveCount(0);
        const clipped = await widget.evaluate(root => {
          const bounds = root.getBoundingClientRect();
          return Array.from(root.querySelectorAll("[data-badge-size] text,[data-stat]")).filter(el=>{
            const r = el.getBoundingClientRect();
            return r.left < bounds.left-1 || r.right > bounds.right+1 || r.top < bounds.top-1 || r.bottom > bounds.bottom+1;
          }).map(el=>el.textContent);
        });
        expect(clipped,game+" "+mode).toEqual([]);
        if (preset) {
          await expect(widget.locator(".compact-pair [data-equipment]")).toHaveCount(2);
          await expect(widget.locator(".obs-standard")).toHaveCount(hasStandard(mode) ? 5 : 0);
          if (mode !== "compact-columns") await expect(widget.locator(".obs-summary")).toHaveCount(1);
          // Measure the slot, not the overflow of asymmetric clipped artwork.
          const row = await widget.locator(".obs-standard > svg").evaluateAll(nodes => nodes.map(el=>{
            const svg = /** @type {SVGSVGElement} */ (el);
            const box = svg.viewBox.baseVal;
            const matrix = svg.getScreenCTM();
            const start = new DOMPoint(box.x,box.y).matrixTransform(matrix);
            return {left:start.x,top:start.y,right:start.x+box.width*matrix.a};
          }));
          if(mode==="vertical"){
            const slots=await widget.locator(".compact-pair > svg").evaluateAll(nodes=>nodes.map(el=>{
              const m=(/** @type {SVGSVGElement} */ (el)).getScreenCTM();
              return [m.e,m.f];
            }));
            expect(slots[1][0]).toBeGreaterThan(slots[0][0]);
            expect(slots[1][1]).toBeCloseTo(slots[0][1],1);
            expect(row).toHaveLength(5);
            expect(row.every(slot=>Math.abs(slot.top-row[0].top)<1)).toBe(true);
          }
          if(row.length) {
            const center = items => (Math.min(...items.map(r=>r.left))+Math.max(...items.map(r=>r.right)))/2;
            const last = row.filter(r=>Math.abs(r.top-row.at(-1).top)<1);
            expect(Math.abs(center(row)-center(last))).toBeLessThan(1);
          }
        }
        if (game==="gi" && ["compact","horizontal","limited"].includes(mode)) {
          await page.mouse.move(1,1);
          if(process.env.STUDIO_GALLERY) await panel.screenshot({path:process.env.STUDIO_GALLERY+"/"+mode+".png"});
          if(mode==="compact") {
            await panel.getByRole("button",{name:"Stream 16:9"}).click();
            await expect(link).toHaveValue(url);
            await expect.poll(async()=> {
              const frame=await panel.locator(".studio-frame").boundingBox();
              const stage=await panel.locator(".studio-stage").boundingBox();
              return frame.height<=stage.height+1 && frame.width<=stage.width+1;
            }).toBe(true);
            const stage=await panel.locator(".studio-stage").boundingBox();
            const frame=await panel.locator(".studio-frame").boundingBox();
            expect(frame.width/frame.height).toBeCloseTo(16/9,2);
            expect(frame.y).toBeGreaterThanOrEqual(stage.y-1);
            expect(frame.y+frame.height).toBeLessThanOrEqual(stage.y+stage.height+1);
            if(process.env.STUDIO_GALLERY) await panel.screenshot({path:process.env.STUDIO_GALLERY+"/stream.png"});
            await panel.getByRole("button",{name:"Overlay",exact:true}).click();
            if(process.env.STUDIO_GALLERY){
              await page.setViewportSize({width:390,height:850});
              await page.mouse.move(1,1);
              await panel.screenshot({path:process.env.STUDIO_GALLERY+"/mobile.png"});
              await page.setViewportSize({width:1366,height:900});
            }
          }
        }
        if (process.platform==="win32") await expect(widget).toHaveScreenshot(game+"-"+mode+".png",{
          omitBackground:true, animations:"disabled", maxDiffPixelRatio:0.002,
        });
      }
    }
    for (let i=1;i<=4;i++) main.scores["custom:test"+i+":BONUS "+i] = 99999;
    await source.goto("/obs/"+game+"?v=2&owner=sample&layout=vertical&lang=ko");
    const extra = source.locator(".studio-source .obs-summary");
    await expect(extra).toHaveCount(1);
    await expect(extra.locator("[data-stat]")).toHaveCount(9);
    await expect(extra.locator('[data-stat="test4"]')).toHaveText("99999");
  });
}
