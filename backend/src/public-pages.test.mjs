import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.mjs";
import { paths } from "../../shared/publicPages.js";

test("public HTML, discovery and app-only URLs", async t => {
  const app = createApp({ users: {}, sessionSecret: "test-only-key-for-public-pages-12345678",
    staticRoot: fileURLToPath(new URL("../../frontend/", import.meta.url)) });
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await new Promise(resolve => server.once("listening", resolve));
  const get = path => fetch("http://127.0.0.1:" + server.address().port + path);
  const sitemap = await (await get("/sitemap.xml")).text();
  assert.match(await (await get("/robots.txt")).text(), /sitemap.xml/);
  const titles = new Set();
  for (const path of paths) {
    for (const suffix of ["", "?lang=en"]) {
      const response = await get(path + suffix);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("x-robots-tag"), null);
      const html = await response.text();
      assert.match(html, /<h1>.+?<\/h1>/);
      assert.match(html, /hreflang="en"/);
      const canonical = html.match(/rel="canonical" href="([^"]+)"/)[1];
      assert.ok(sitemap.includes("<loc>" + canonical + "</loc>"));
      assert.ok(canonical.endsWith(path + suffix));
      titles.add(html.match(/<title>(.+?)<\/title>/)[1]);
    }
  }
  assert.equal(titles.size, paths.length * 2);
  for (const path of ["/login","/register","/obs/ww","/admin","/account","/u/demo/gi"]) {
    const response = await get(path);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("x-robots-tag"), "noindex");
  }
  assert.equal((await get("/not-a-page")).status, 404);
  assert.equal((await get("/obs/invalid")).status, 404);
});
