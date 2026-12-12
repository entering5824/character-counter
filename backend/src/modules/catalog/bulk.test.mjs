import test from "node:test";
import assert from "node:assert/strict";
import { createBulkCatalog } from "./bulk.mjs";
import { createApp } from "../../app.mjs";
import { createSessionCodec } from "../auth/sessions.mjs";

function fixture() {
  let docs = [{ _id: "1", name: "One", game: "gi", pool: "limited", order: 10, active: true, revision: 1 }, { _id: "2", name: "Two", game: "gi", pool: "limited", order: 20, active: false, revision: 2 }, { _id: "3", name: "Three", game: "zzz", pool: "standard", order: 0, active: true, revision: 0 }];
  const repoFor = (get) => ({ findById: async (id) => structuredClone(get().find((doc) => doc._id === id) || null), update: async (id, revision, patch) => { const doc = get().find((item) => item._id === id && item.revision === revision); if (!doc) return null; Object.assign(doc, patch); doc.revision += 1; return structuredClone(doc); } });
  const repository = repoFor(() => docs);
  const service = createBulkCatalog({ repository, transaction: async (callback) => { const draft = structuredClone(docs); const result = await callback(repoFor(() => draft)); docs = draft; return result; } });
  return { service, docs: () => docs, change: () => { docs[0].revision += 1; } };
}

test("bulk preview and apply only change selected characters", async () => {
  const data = fixture();
  const payload = { game: "gi", action: { type: "hide" }, items: [{ id: "1", expectedRevision: 1 }, { id: "2", expectedRevision: 2 }] };
  const result = await data.service.preview(payload);
  assert.equal(result.summary.errors, 0);
  assert.equal(result.rows[0].name, "One");
  assert.deepEqual(await data.service.apply({ ...payload, confirm: true, previewHash: result.previewHash }), { ok: true, updated: 2 });
  assert.equal(data.docs()[0].active, false);
  assert.equal(data.docs()[2].active, true);
});

test("stale, duplicate and other-game rows cannot modify data", async () => {
  const data = fixture();
  const payload = { game: "gi", action: { type: "hide" }, items: [{ id: "1", expectedRevision: 1 }] };
  const result = await data.service.preview(payload);
  data.change();
  await assert.rejects(data.service.apply({ ...payload, confirm: true, previewHash: result.previewHash }), { status: 409 });
  assert.equal(data.docs()[0].active, true);
  await assert.rejects(data.service.preview({ ...payload, items: [...payload.items, ...payload.items] }), { status: 400 });
  const wrongGame = await data.service.preview({ ...payload, items: [{ id: "3", expectedRevision: 0 }] });
  assert.equal(wrongGame.summary.errors, 1);
});

test("bulk equipment links preview revisions and preserve the assigned image", async () => {
  const data = fixture();
  const payload = { game: "gi", action: { type: "equipment", mode: "assign", equipment: { slug: "signature-sword", name: "Signature Sword" } }, items: [{ id: "1", expectedRevision: 1 }] };
  const preview = await data.service.preview(payload);
  assert.deepEqual(preview.rows[0].nextEquipment, { slug: "signature-sword", name: "Signature Sword" });
  assert.deepEqual(await data.service.apply({ ...payload, confirm: true, previewHash: preview.previewHash }), { ok: true, updated: 1 });
  assert.deepEqual(data.docs()[0].signatureWeapon, { slug: "signature-sword", name: "Signature Sword", imagePath: null });
  const clearPayload = { game: "gi", action: { type: "equipment", mode: "clear" }, items: [{ id: "1", expectedRevision: 2 }] };
  const clearPreview = await data.service.preview(clearPayload);
  assert.equal(clearPreview.rows[0].currentEquipment.slug, "signature-sword");
  await data.service.apply({ ...clearPayload, confirm: true, previewHash: clearPreview.previewHash });
  assert.equal(data.docs()[0].signatureWeapon, null);
});

test("bulk equipment defaults restore each character mapping and preserve matching images", async () => {
  const data = fixture();
  data.docs()[0].signatureWeapon = { slug: "default-bow", name: "Current Name", imagePath: "assets/default-bow.webp" };
  const payload = { game: "gi", action: { type: "equipment", mode: "restore" }, items: [
    { id: "1", expectedRevision: 1, equipment: { slug: "default-bow", name: "Default Bow" } },
    { id: "2", expectedRevision: 2, equipment: null },
  ] };
  const preview = await data.service.preview(payload);
  assert.deepEqual(preview.rows.map((row) => row.nextEquipment), [{ slug: "default-bow", name: "Default Bow" }, null]);
  assert.deepEqual(await data.service.apply({ ...payload, confirm: true, previewHash: preview.previewHash }), { ok: true, updated: 2 });
  assert.deepEqual(data.docs()[0].signatureWeapon, { slug: "default-bow", name: "Default Bow", imagePath: "assets/default-bow.webp" });
  assert.equal(data.docs()[1].signatureWeapon, null);
});

test("catalog reorder is revision checked and scoped to one game and pool", async () => {
  const data = fixture();
  const payload = { game: "gi", poolType: "limited", items: [{ id: "1", expectedRevision: 1, order: 20 }, { id: "2", expectedRevision: 2, order: 10 }] };
  assert.deepEqual(await data.service.reorder(payload), { ok: true, updated: 2 });
  assert.equal(data.docs()[0].order, 20);
  assert.equal(data.docs()[1].order, 10);
  await assert.rejects(data.service.reorder({ ...payload, items: [{ id: "1", expectedRevision: 1, order: 10 }] }), { status: 409 });
  await assert.rejects(data.service.reorder({ ...payload, items: [{ id: "3", expectedRevision: 0, order: 10 }] }), { status: 409 });
});

test("bulk and reorder endpoints enforce settings and catalog capabilities", async () => {
  const data = fixture(); const secret = "test-session-secret-for-rebuild-only-12345";
  const owner = { username: "hxrmtgenter", role: "admin", sessionVersion: 0 }; const other = { username: "alice", role: "user", sessionVersion: 0 };
  const app = createApp({ users: { findByUsername: async (name) => [owner, other].find((user) => user.username === name) }, adminCatalog: { update: async () => { throw new Error("reorder route fell through to character ID route"); } }, catalogBulk: data.service, sessionSecret: secret });
  const server = await new Promise((resolve) => { const instance = app.listen(0, "127.0.0.1", () => resolve(instance)); });
  const url = `http://127.0.0.1:${server.address().port}/api/settings/characters/bulk/preview`;
  const codec = createSessionCodec({ secret, ttlSeconds: 28800 });
  try {
    assert.equal((await fetch(url, { method: "POST", headers: { authorization: `Bearer ${codec.issue(other)}`, "content-type": "application/json" }, body: "{}" })).status, 403);
    assert.equal((await fetch(url, { method: "POST", headers: { authorization: `Bearer ${codec.issue(owner)}`, "content-type": "application/json" }, body: JSON.stringify({ game: "gi", action: { type: "show" }, items: [{ id: "1", expectedRevision: 1 }] }) })).status, 200);
    const equipmentUrl = `http://127.0.0.1:${server.address().port}/api/admin/equipment-links/bulk/preview`;
    const equipmentPayload = { game: "gi", action: { type: "equipment", mode: "clear" }, items: [{ id: "1", expectedRevision: 1 }] };
    assert.equal((await fetch(equipmentUrl, { method: "POST", headers: { authorization: `Bearer ${codec.issue(other)}`, "content-type": "application/json" }, body: JSON.stringify(equipmentPayload) })).status, 403);
    assert.equal((await fetch(equipmentUrl, { method: "POST", headers: { authorization: `Bearer ${codec.issue(owner)}`, "content-type": "application/json" }, body: JSON.stringify(equipmentPayload) })).status, 200);
    const reorderUrl = `http://127.0.0.1:${server.address().port}/api/settings/characters/reorder`;
    const reorderPayload = { game: "gi", poolType: "limited", items: [{ id: "1", expectedRevision: 1, order: 20 }, { id: "2", expectedRevision: 2, order: 10 }] };
    assert.equal((await fetch(reorderUrl, { method: "PATCH", headers: { authorization: `Bearer ${codec.issue(other)}`, "content-type": "application/json" }, body: JSON.stringify(reorderPayload) })).status, 403);
    assert.equal((await fetch(reorderUrl, { method: "PATCH", headers: { authorization: `Bearer ${codec.issue(owner)}`, "content-type": "application/json" }, body: JSON.stringify(reorderPayload) })).status, 200);
  } finally { await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
});
