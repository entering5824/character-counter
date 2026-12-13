import test from "node:test";
import assert from "node:assert/strict";
import { createV3AssetsService } from "../../backend/legacy/services/v3-assets.service.mjs";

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

test("legacy Storage cannot be changed", async () => {
  const service = createV3AssetsService({ config: {} });
  for (const operation of ["remove","upload","replace"]) await assert.rejects(service[operation]("gi", {}), { status: 403 });
});
