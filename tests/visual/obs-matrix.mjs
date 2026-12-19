import { chromium } from "playwright";
import express from "express";
import assert from "node:assert/strict";
import { once } from "node:events";

const app = express();
app.use(express.static("node_modules/.cache/obs-storybook"));
const server = app.listen(0,"127.0.0.1");
await once(server,"listening");
const address = server.address();
assert.ok(address && typeof address !== "string");
const browser = await chromium.launch();
try {
  const page = await browser.newPage({viewport:{width:1280,height:720},reducedMotion:"reduce"});
  const errors = [];
  page.on("pageerror", e=>errors.push(e.message));
  for (const game of ["gi","hsr","zzz","ww"]) {
    for (const layout of ["compact","compact-limited","compact-columns"]) {
      for (const count of [1,4,6,12]) {
        const args = `game:${game};layout:${layout};count:${count};missing:${count===1}`;
        await page.goto(`http://127.0.0.1:${address.port}/iframe.html?id=obs-playground--columns&viewMode=story&args=${args}`);
        const svg = page.locator(`svg.obs-widget[data-game="${game}"]`);
        await svg.waitFor({timeout:5000}).catch(async err=>{ console.error(errors,(await page.locator("body").innerText()).slice(0,320)); throw err; });
        const cards = svg.locator(".compact-pair");
        assert.equal(await svg.locator("[data-equipment]").count(),count,args);
        assert.equal(await svg.getAttribute("data-layout"),layout==="compact-columns"?layout:"compact");
        if (layout==="compact-columns") {
          const rows = await cards.evaluateAll(nodes=>nodes.map(n=>n.getAttribute("transform")));
          assert.equal(rows.length,count,args);
          assert.equal(new Set(rows).size,count,args);
          assert.equal(await svg.locator(".obs-stat-column").count(),1);
        }
        if (count===1) await svg.locator("text").filter({hasText:/^UN$/}).first().waitFor({timeout:3000});
      }
    }
    console.log(game,"12 cases passed");
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
  server.close();
}

