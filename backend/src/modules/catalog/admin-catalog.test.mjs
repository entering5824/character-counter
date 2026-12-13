import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../../app.mjs";
import { createSessionCodec } from "../auth/sessions.mjs";
import { createAdminCatalog } from "./admin-catalog.mjs";

const secret = "test-session-secret-for-rebuild-only-12345";
const owner = { username: "hxrmtgenter", role: "admin", sessionVersion: 0 };
const ordinary = { username: "alice", role: "user", sessionVersion: 0 };
const docs = [{ _id: "1", game: "gi", slug: "one", name: "One", active: true, pool: "limited" }, { _id: "2", game: "gi", slug: "two", name: "Two", active: false, pool: "standard" }];
const repository = { async list(filter, offset, limit) {
  const items = docs.filter((doc) => doc.game === filter.game && (filter.active === undefined || doc.active === filter.active) && (!filter.pool || doc.pool === filter.pool) && (!filter.$or || filter.$or.some((clause) => { const [key, regex] = Object.entries(clause)[0]; return regex.test(String(doc[key] || "")); })));
  return { items: items.slice(offset, offset + limit), total: items.length };
} };

test("catalog paging, filters and literal search preserve the existing contract", async () => {
  const catalog = createAdminCatalog({ repository });
  const first = await catalog.list({ game: "genshin", limit: "1" });
  assert.equal(first.total, 2);
  assert.equal(first.items[0].slug, "one");
  const second = await catalog.list({ game: "gi", limit: "1", cursor: first.nextCursor });
  assert.equal(second.items[0].slug, "two");
  assert.equal(second.nextCursor, null);
  assert.equal((await catalog.list({ game: "gi", status: "hidden" })).items[0].slug, "two");
  assert.equal((await catalog.list({ game: "gi", q: ".*" })).total, 0);
  await assert.rejects(catalog.list({ game: "gi", cursor: "invalid" }), { status: 400 });
});

test("private catalog denies anonymous and ordinary admin accounts", async () => {
  const users = { findByUsername: async (username) => [owner, ordinary].find((user) => user.username === username) };
  const app = createApp({ users, adminCatalog: createAdminCatalog({ repository }), sessionSecret: secret });
  const server = await new Promise((resolve) => { const instance = app.listen(0, "127.0.0.1", () => resolve(instance)); });
  const url = `http://127.0.0.1:${server.address().port}/api/settings/characters?game=gi`;
  const codec = createSessionCodec({ secret, ttlSeconds: 28800 });
  try {
    assert.equal((await fetch(url)).status, 401);
    assert.equal((await fetch(url, { headers: { authorization: `Bearer ${codec.issue(ordinary)}` } })).status, 403);
    assert.equal((await fetch(url, { method: "POST", headers: { authorization: `Bearer ${codec.issue(ordinary)}`, "content-type": "application/json" }, body: JSON.stringify({ game: "gi", name: "Test" }) })).status, 403);
    assert.equal((await fetch(url, { method: "POST", headers: { authorization: `Bearer ${codec.issue(owner)}`, "content-type": "application/json" }, body: JSON.stringify({ game: "invalid", name: "Test" }) })).status, 400);
    const response = await fetch(url, { headers: { authorization: `Bearer ${codec.issue(owner)}` } });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).total, 2);
  } finally { await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
});

test("creation and revision-checked edits preserve equipment images and reject stale writes", async () => {
  /** @type {{game: string, name: string, slug: string, _id: string, revision: number, signatureWeapon: {imagePath?: string}}} */
  let record = null;
  const storage = {
    async findBySlug(game, slug) { return record?.game === game && record.slug === slug ? structuredClone(record) : null; },
    async findById(id) { return record?._id === id ? structuredClone(record) : null; },
    async insert(doc) { record = { ...structuredClone(doc), _id: "item" }; return "item"; },
    async update(_id, revision, patch) { if (record.revision !== revision) return null; record = { ...record, ...structuredClone(patch), revision: revision + 1 }; return structuredClone(record); },
  };
  const catalog = createAdminCatalog({ repository: storage });
  const created = await catalog.create({ game: "genshin", name: "  Ánh Sao  ", equipment: { slug: "sword", name: "Sword" } });
  assert.equal(created.slug, "anh-sao");
  await assert.rejects(catalog.create({ game: "gi", name: "Ánh Sao" }), { status: 409 });
  record.signatureWeapon.imagePath = "assets/sword.webp";
  const updated = await catalog.update("item", { expectedRevision: 0, name: "Tên mới", equipment: { slug: "sword", name: "Renamed" } });
  assert.equal(updated.signatureWeapon.imagePath, "assets/sword.webp");
  await assert.rejects(catalog.update("item", { expectedRevision: 0, name: "Lỗi thời" }), { status: 409 });
  await assert.rejects(catalog.update("item", { expectedRevision: 1, slug: "new-id" }), { status: 409 });
  assert.equal(record.name, "Tên mới");
  const changed = await catalog.update("item", { expectedRevision: 1, equipment: { slug: "other", name: "Other" } });
  assert.equal(changed.signatureWeapon.imagePath, null);
  const withPaths = await catalog.update("item", { expectedRevision: 2, imagePath: "assets/hero.webp", signatureWeapon: { slug: "other", name: "Named weapon", imagePath: "assets/weapon.webp" } });
  assert.equal(withPaths.imagePath, "assets/hero.webp");
  assert.deepEqual(withPaths.signatureWeapon, { slug: "other", name: "Named weapon", imagePath: "assets/weapon.webp" });
  await assert.rejects(catalog.update("item", { expectedRevision: 3, imagePath: "../unsafe" }), { status: 400 });
  const cleared = await catalog.update("item", { expectedRevision: 3, imagePath: null, signatureWeapon: null });
  assert.equal(cleared.imagePath, null);
  assert.equal(cleared.signatureWeapon, null);
});
