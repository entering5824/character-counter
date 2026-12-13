import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

test("offline navigation uses the integrated app shell for admin routes", async () => {
  const handlers = {};
  const store = new Map();
  let online = true;
  const self = { location: { origin: "https://local.test" }, addEventListener: (name, fn) => { handlers[name] = fn; }, skipWaiting() {}, clients: { claim() {} } };
  const caches = { open: async () => ({ put: async (key, value) => store.set(key, await value.text()), addAll: async () => {}, keys: async () => [] }), match: async (key) => store.has(key) ? new Response(store.get(key)) : undefined, keys: async () => [] };
  const fetch = async () => { if (!online) throw new Error("offline"); return new Response("main-shell"); };
  vm.runInNewContext(fs.readFileSync(new URL("../../frontend/public/sw.js", import.meta.url), "utf8"), { self, caches, fetch, Response, URL, Promise });
  async function visit(url) {
    /** @type {Promise<Response>} */
    let result;
    handlers.fetch({ request: { url, method: "GET", mode: "navigate" }, respondWith: (promise) => { result = promise; } }); return (await result).text(); }
  await visit("https://local.test/");
  await visit("https://local.test/admin/zzz/characters");
  await visit("https://local.test/admin/accounts");
  online = false;
  assert.equal(await visit("https://local.test/"), "main-shell");
  assert.equal(await visit("https://local.test/admin/zzz/characters"), "main-shell");
  assert.equal(await visit("https://local.test/admin/accounts"), "main-shell");
  assert.equal(await visit("https://local.test/admin.html"), "main-shell");
});
