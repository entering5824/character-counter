import test from "node:test";
import assert from "node:assert/strict";
import { createCatalogImport } from "./import.mjs";
import { createApp } from "../../app.mjs";
import { createSessionCodec } from "../auth/sessions.mjs";

function fixture() {
  let docs = [{ _id: "1", game: "gi", slug: "hero", name: "Hero", revision: 2, active: true, signatureWeapon: { slug: "sword", name: "Sword", imagePath: "sword.webp" } }];
  function repoFor(getDocs) {
    return {
      findBySlug: async (game, slug) => structuredClone(getDocs().find((item) => item.game === game && item.slug === slug) || null),
      findById: async (id) => structuredClone(getDocs().find((item) => item._id === id) || null),
      insert: async (doc) => { const id = String(getDocs().length + 1); getDocs().push({ ...structuredClone(doc), _id: id }); return id; },
      update: async (id, revision, patch) => { const item = getDocs().find((row) => row._id === id && row.revision === revision); if (!item) return null; Object.assign(item, structuredClone(patch)); item.revision += 1; return structuredClone(item); },
    };
  }
  const repository = repoFor(() => docs);
  const service = createCatalogImport({ repository, transaction: async (callback) => { const draft = structuredClone(docs); const result = await callback(repoFor(() => draft)); docs = draft; return result; } });
  return { service, docs: () => docs, change: () => { docs[0].revision += 1; } };
}

test("import previews, applies atomically and preserves omitted image fields", async () => {
  const data = fixture();
  const payload = { game: "gi", mode: "upsert", rows: [{ name: "Hero updated", slug: "hero" }, { name: "New hero", slug: "new-hero", pool: "limited" }] };
  const preview = await data.service.preview(payload);
  assert.equal(preview.summary.errors, 0);
  assert.deepEqual(preview.rows.map((row) => row.action), ["update", "create"]);
  assert.deepEqual(await data.service.apply({ ...payload, previewHash: preview.previewHash, confirm: true }), { ok: true, inserted: 1, updated: 1 });
  assert.equal(data.docs()[0].signatureWeapon.imagePath, "sword.webp");
  await assert.rejects(data.service.apply({ ...payload, previewHash: preview.previewHash, confirm: true }), { status: 409 });
});

test("stale, invalid and duplicate rows never write", async () => {
  const data = fixture();
  const payload = { game: "gi", rows: [{ name: "Hero", slug: "hero" }] };
  const preview = await data.service.preview(payload);
  data.change();
  await assert.rejects(data.service.apply({ ...payload, previewHash: preview.previewHash, confirm: true }), { status: 409 });
  assert.equal(data.docs()[0].name, "Hero");
  const duplicate = await data.service.preview({ game: "gi", rows: [{ name: "A", slug: "same" }, { name: "B", slug: "same" }] });
  assert.equal(duplicate.summary.errors, 1);
  await assert.rejects(data.service.apply({ game: "gi", rows: [{ name: "A", slug: "same" }, { name: "B", slug: "same" }], previewHash: duplicate.previewHash, confirm: true }), { status: 400 });
  assert.equal(data.docs().length, 1);
});

test("import endpoints require settings capability", async () => {
  const data = fixture();
  const secret = "test-session-secret-for-rebuild-only-12345";
  const owner = { username: "hxrmtgenter", role: "admin", sessionVersion: 0 }; const other = { username: "alice", role: "user", sessionVersion: 0 };
  const users = { findByUsername: async (name) => [owner, other].find((user) => user.username === name) };
  const app = createApp({ users, catalogImport: data.service, sessionSecret: secret });
  const server = await new Promise((resolve) => { const instance = app.listen(0, "127.0.0.1", () => resolve(instance)); });
  const url = `http://127.0.0.1:${server.address().port}/api/settings/characters/import/preview`;
  const codec = createSessionCodec({ secret, ttlSeconds: 28800 });
  try {
    assert.equal((await fetch(url, { method: "POST", headers: { authorization: `Bearer ${codec.issue(other)}`, "content-type": "application/json" }, body: "{}" })).status, 403);
    const response = await fetch(url, { method: "POST", headers: { authorization: `Bearer ${codec.issue(owner)}`, "content-type": "application/json" }, body: JSON.stringify({ game: "gi", rows: [{ name: "New" }] }) });
    assert.equal(response.status, 200);
  } finally { await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
});
