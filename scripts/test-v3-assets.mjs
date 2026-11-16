import test from "node:test";
import assert from "node:assert/strict";
import { createV3AssetsService } from "../server/services/v3-assets.service.mjs";
import { findManifestReferences } from "../server/services/storage-list.mjs";

test("V3 storage inventory and assignment use embedded character paths", async () => {
  const updates = [];
  const service = createV3AssetsService({
    config: { assetBaseUrl: "https://example.test" },
    charactersRepository: { findById: async () => ({ game: "gi", revision: 3 }) },
    charactersService: { update: async (id, patch) => { updates.push({ id, patch }); return patch; }, invalidate: () => {} },
    listObjects: async (_config, prefix) => [{ name: prefix.endsWith("characters") ? "hero.webp" : "great-sword.webp", storagePath: `${prefix}/${prefix.endsWith("characters") ? "hero.webp" : "great-sword.webp"}`, metadata: { size: 12 } }],
  });
  const inventory = await service.scan("gi");
  assert.equal(inventory.assets.length, 2);
  await service.assign("id", "gi", { characterAssetPath: inventory.assets[0].storagePath, weaponAssetPath: inventory.assets[1].storagePath, expectedRevision: 3 });
  assert.deepEqual(updates[0].patch, { expectedRevision: 3, imagePath: inventory.assets[0].storagePath, signatureWeapon: { slug: "great-sword", name: "great sword", imagePath: inventory.assets[1].storagePath } });
  await assert.rejects(service.assign("id", "gi", { weaponAssetPath: "other/path.webp" }), /invalid asset/);
  await assert.rejects(service.assign("id", "zzz", { characterAssetPath: inventory.assets[0].storagePath }), /character not found/);
});

test("manifest references block deletion and unreadable manifests fail closed", async () => {
  const config = { supabaseUrl: "https://example.test", supabaseBucket: "bucket", supabaseServiceRoleKey: "sb_secret_test" };
  const originalFetch = globalThis.fetch;
  let badManifest = false;
  globalThis.fetch = async (url, options) => url.includes('/object/list/')
    ? { ok: true, json: async () => JSON.parse(options.body).prefix === 'manifests' ? [{ id: null, name: 'nested' }] : [{ id: '1', name: 'catalog.json' }] }
    : badManifest ? { ok: false } : { ok: true, json: async () => ({ images: ['assets/games/genshin-impact/characters/hero.png'] }) };
  try {
    const path = 'assets/games/genshin-impact/characters/hero.png';
    assert.deepEqual(await findManifestReferences(config, path), ['manifests/nested/catalog.json']);
    const service = createV3AssetsService({ config, charactersRepository: { findAllByGame: async () => [] }, charactersService: {}, listObjects: async (_config, prefix) => prefix.endsWith('characters') ? [{ name: 'hero.png', storagePath: path, metadata: { size: 10 } }] : [] });
    await assert.rejects(service.remove('gi', path), /manifest/);
    badManifest = true;
    await assert.rejects(service.remove('gi', path), /chưa xóa/);
  } finally { globalThis.fetch = originalFetch; }
});

test("uploads validate image bytes and deletion refuses referenced images", async () => {
  const path = "assets/games/genshin-impact/characters/legacy-hero.png";
  let referenced = true;
  const service = createV3AssetsService({
    config: { supabaseUrl: "https://example.test", supabaseBucket: "bucket", supabaseServiceRoleKey: "sb_secret_test" },
    charactersRepository: { findAllByGame: async (game) => game === "gi" && referenced ? [{ imagePath: path }] : [] },
    charactersService: {},
    findManifestRefs: async () => [],
    listObjects: async (_config, prefix) => prefix.endsWith("characters") ? [{ name: path.split("/").at(-1), storagePath: path, metadata: { size: 8 } }] : [],
  });
  await assert.rejects(service.upload("gi", { kind: "character", type: "image/png", data: Buffer.from("not an image").toString("base64") }), /content does not match/);
  await assert.rejects(service.remove("gi", path), /đang được/);
  await assert.rejects(service.remove("gi", "unrelated.png"), /Không tìm thấy/);
  referenced = false;
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options) => { calls.push({ url, options }); return { ok: true }; };
  try {
    const result = await service.upload("gi", { kind: "character", name: "Hero.png", type: "image/png", data: "iVBORw0KGgo=" });
    assert.match(result.storagePath, /\/hero-[\da-f-]+\.png$/);
    await service.remove("gi", path);
    assert.equal(calls[0].options.method, "POST");
    assert.deepEqual(JSON.parse(calls[1].options.body), { prefixes: [path] });
  } finally { globalThis.fetch = originalFetch; }
});

test("replacing a weapon image preserves the linked weapon identity", async () => {
  const service = createV3AssetsService({
    config: { assetBaseUrl: "https://example.test" },
    charactersRepository: { findById: async () => ({ game: "gi", signatureWeapon: { slug: "old-weapon", name: "Old Weapon", imagePath: "old.png" } }) },
    charactersService: { update: async (_id, patch) => patch, invalidate: () => {} },
    listObjects: async (_config, prefix) => [{ name: "different-name.png", storagePath: `${prefix}/different-name.png`, metadata: { size: 10 } }],
  });
  const { assets } = await service.scan("gi");
  const result = await service.assign("id", "gi", { weaponAssetPath: assets.find((asset) => asset.kind === "weapon").storagePath, preserveWeapon: true });
  assert.deepEqual(result.signatureWeapon, { slug: "old-weapon", name: "Old Weapon", imagePath: assets.find((asset) => asset.kind === "weapon").storagePath });
  const replacement = await service.assign("id", "gi", { weaponAssetPath: assets.find((asset) => asset.kind === "weapon").storagePath, preserveWeapon: false });
  assert.equal(replacement.signatureWeapon.slug, "different-name");
  const cleared = await service.assign("id", "gi", { weaponAssetPath: null, characterAssetPath: null });
  assert.equal(cleared.imagePath, null);
  assert.deepEqual(cleared.signatureWeapon, { slug: "old-weapon", name: "Old Weapon", imagePath: null });
});

test("replacing a storage object validates its path and type and refreshes inventory URLs", async () => {
  const path = 'assets/games/genshin-impact/characters/hero.png';
  let version = 'before';
  const config = { supabaseUrl: 'https://example.test', supabaseBucket: 'bucket', supabaseServiceRoleKey: 'sb_secret_test' };
  const service = createV3AssetsService({ config, charactersRepository: {}, charactersService: {}, listObjects: async (_config, prefix) => prefix.endsWith('characters') ? [{ name: 'hero.png', storagePath: path, updated_at: version, metadata: { size: 8 } }] : [] });
  const payload = { storagePath: path, type: 'image/png', data: 'iVBORw0KGgo=' };
  assert.match((await service.scan('gi')).assets[0].url, /v=before$/);
  await assert.rejects(service.replace('gi', { ...payload, storagePath: 'other/hero.png' }), /Không tìm thấy/);
  await assert.rejects(service.replace('gi', { ...payload, type: 'image/gif', data: Buffer.from('GIF89a').toString('base64') }), /cùng định dạng/);
  const originalFetch = globalThis.fetch;
  let request;
  globalThis.fetch = async (url, options) => { request = { url, options }; version = 'after'; return { ok: true }; };
  try {
    await service.replace('gi', payload);
    assert.equal(request.options.method, 'PUT');
    assert.match((await service.inventory('gi')).assets[0].url, /v=after$/);
  } finally { globalThis.fetch = originalFetch; }
});
