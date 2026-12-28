import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.mjs";
import { paths, publicCopy, gamePaths } from "../../shared/publicPages.js";

test("public HTML, discovery and app-only URLs", async t => {
  const app = createApp({ users: {}, sessionSecret: "test-only-key-for-public-pages-12345678",
    staticRoot: fileURLToPath(new URL("../../frontend/", import.meta.url)) });
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await new Promise(resolve => server.once("listening", resolve));
  const get = path => fetch("http://127.0.0.1:" + server.address().port + path);
  const sitemap = await (await get("/sitemap.xml")).text();
  assert.match(await (await get("/robots.txt")).text(), /sitemap.xml/);
  assert.ok((await get("/privacy/?lang=vi&utm_source=qa")).url.endsWith("/privacy?utm_source=qa"));
  assert.ok((await get("/terms/?lang=en")).url.endsWith("/terms?lang=en"));
  assert.equal((await get("/api/admin/analytics/measurements")).status, 404);
  assert.doesNotMatch(await (await get("/")).text(), /cc-measurements/);
  const titles = new Set();
  for (const path of paths) {
    for (const suffix of ["", "?lang=en"]) {
      const response = await get(path + suffix);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("x-frame-options"), "SAMEORIGIN");
      assert.match(response.headers.get("content-security-policy"), /frame-ancestors 'self'/);
      const policy = response.headers.get("content-security-policy").split("; ");
      assert.ok(policy.includes("script-src 'self' https://challenges.cloudflare.com"));
      assert.ok(policy.includes("frame-src 'self' https://challenges.cloudflare.com"));
      assert.ok(policy.includes("form-action 'self'"));
      assert.match(response.headers.get("permissions-policy"), /camera=\(\)/);
      assert.equal(response.headers.get("x-robots-tag"), null);
      const html = await response.text();
      assert.match(html, /<h1>.+?<\/h1>/);
      const copy = publicCopy(suffix ? "en" : "vi");
      if (path === "/guides/obs-overlay") {
        assert.ok(html.includes('href="https://youtu.be/jO1WVv4kI30">' + copy.demoVideoLabel + '</a>'));
      }
      if (Object.hasOwn(gamePaths, path)) {
        assert.ok(html.includes(copy.guide));
        for (const [question] of copy.answers) assert.ok(html.includes(question));
      }
      const article = copy.articles[path];
      for (const [heading, body] of article || []) {
        assert.ok(html.includes(heading));
        assert.ok(html.includes(body.replaceAll("&", "&amp;")));
      }
      assert.match(html, /hreflang="en"/);
      assert.match(html, /hreflang="x-default"/);
      assert.equal(html.match(/property="og:description" content="([^"]+)"/)[1], html.match(/name="description" content="([^"]+)"/)[1]);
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
  assert.equal((await get("/obs/gi")).headers.get("x-frame-options"), null);
  assert.equal((await get("/not-a-page")).status, 404);
  assert.equal((await get("/obs/invalid")).status, 404);
});

test("Showcase includes public totals and remains available during slow or failed reads", async t => {
  let mode = "ready";
  const publicService = {
    async stats() {
      if (mode === "failed") throw new Error("private diagnostic");
      if (mode === "slow") return new Promise(() => {});
      return { totalUniqueStreamers: 23, activeLast7Days: 4, totalPullsTracked: { gi: 1234, ww: 1 } };
    },
  };
  const app = createApp({ users: {}, publicService, sessionSecret: "test-only-key-for-public-pages-12345678",
    staticRoot: fileURLToPath(new URL("../../frontend/", import.meta.url)) });
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await new Promise(resolve => server.once("listening", resolve));
  const html = async suffix => {
    const response = await fetch("http://127.0.0.1:" + server.address().port + "/showcase" + suffix,
      { signal: AbortSignal.timeout(3000) });
    assert.equal(response.status, 200);
    return response.text();
  };
  assert.ok((await html("")).includes("<dd>1.235</dd>"));
  assert.ok((await html("?lang=en")).includes("Genshin Impact</dt><dd>1,234</dd>"));
  for (mode of ["failed", "slow"]) {
    const body = await html("?lang=en");
    assert.doesNotMatch(body, /<dd>|private diagnostic/);
    assert.match(body, /One pull may count in several categories/);
  }
});
