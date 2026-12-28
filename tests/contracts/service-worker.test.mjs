import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { paths } from "../../shared/publicPages.js";

test("offline navigation uses the integrated app shell for admin routes", async () => {
  const handlers = {};
  const store = new Map();
  let online = true;
  const self = { location: { origin: "https://local.test" }, addEventListener: (name, fn) => { handlers[name] = fn; }, skipWaiting() {}, clients: { claim() {} } };
  const caches = { open: async () => ({ put: async (key, value) => store.set(key, await value.text()), addAll: async () => {}, keys: async () => [] }), match: async (key) => store.has(key) ? new Response(store.get(key)) : undefined, keys: async () => [] };
  const fetch = async request => { if (!online) throw new Error("offline"); return new Response(request.url.endsWith("/") ? "main-shell" : request.url); };
  vm.runInNewContext(fs.readFileSync(new URL("../../frontend/public/sw.js", import.meta.url), "utf8"), { self, caches, fetch, Response, URL, Promise });
  async function visit(url) {
    /** @type {Promise<Response>} */
    let result;
    const pending = [];
    handlers.fetch({ waitUntil: work => pending.push(work), request: { url, method: "GET", mode: "navigate" }, respondWith: (promise) => { result = promise; } });
    const response = await result;
    await Promise.all(pending);
    return response.text();
  }
  await visit("https://local.test/");
  await visit("https://local.test/?utm_source=private");
  await visit("https://local.test/admin/zzz/characters");
  await visit("https://local.test/admin/accounts");
  await visit("https://local.test/privacy?lang=en");
  await visit("https://local.test/obs/gi?owner=sample");
  assert.deepEqual([...store.keys()], ["/", "/privacy?lang=en"]);
  for (const path of paths) {
    await visit("https://local.test" + path + "?lang=en");
    assert.ok(store.has(path + "?lang=en"), path);
  }
  online = false;
  assert.equal(await visit("https://local.test/privacy?lang=en"), "https://local.test/privacy?lang=en");
  assert.equal(await visit("https://local.test/"), "main-shell");
  assert.equal(await visit("https://local.test/admin/zzz/characters"), "main-shell");
  assert.equal(await visit("https://local.test/admin/accounts"), "main-shell");
  assert.equal(await visit("https://local.test/admin.html"), "main-shell");
});

test("public assets survive cache quota errors and tracking URLs bypass runtime caching", async () => {
  const handlers = {};
  const self = { location: { origin: "https://local.test" }, addEventListener: (name, fn) => { handlers[name] = fn; } };
  const caches = { match: async () => { throw Error("unavailable"); },
    open: async () => ({ put: async () => { throw Error("quota"); } }) };
  const fetch = async () => Object.defineProperty(new Response("online"), "type", { value: "basic" });
  vm.runInNewContext(fs.readFileSync(new URL("../../frontend/public/sw.js", import.meta.url), "utf8"), { self, caches, fetch, Response, URL, Promise });
  const pending = [];
  function get(path) {
    /** @type {Promise<Response> | undefined} */
    let result;
    handlers.fetch({ request: { url: self.location.origin + path, method: "GET", destination: "script" },
      respondWith(promise) { result = promise; }, waitUntil(work) { pending.push(work); } });
    return result;
  }
  for (const path of ["/u/alice.png", "/obs/gi?owner=name", "/api/state.js", "/API/state.js",
    "/assets/app-12345678.js?token=sample", "/sw.js", "/status"]) assert.equal(get(path), undefined, path);
  for (const path of ["/assets/app-12345678.js", "/assets/locales/en-12345678.js", "/fonts/demo.woff2"]) {
    const response = await get(path);
    assert.ok(response);
    assert.equal(await response.text(), "online");
  }
  await Promise.all(pending);
});
