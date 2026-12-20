import test from "node:test";
import assert from "node:assert/strict";
import { createAssetsService, createStorageInventory } from "./assets.mjs";
import { createApp } from "../../app.mjs";
import { createSessionCodec } from "../auth/sessions.mjs";
import { createManifestReferenceScanner } from "./manifests.mjs";

test("library separates in-use, manifest source, unused and unchecked images", async () => {
  const assets = ["used", "source", "unused", "unknown"].map((name) => ({ storagePath: `${name}.webp`, kind: "weapon", ready: true, manifestChecked: name !== "unknown", manifestReferences: name === "source" ? ["manifests/game.json"] : [] }));
  const service = createAssetsService({ inventory: { scan: async () => ({ game: "gi", assets }) }, characters: { listAssetsByGame: async () => [{ slug: "hero", name: "Hero", signatureWeapon: { imagePath: "used.webp" } }] } });
  const result = await service.scan("gi");
  assert.deepEqual(result.assets.map((asset) => asset.usage), ["used", "source", "unused", "unknown"]);
  assert.deepEqual(result.assets.map((asset) => asset.protected), [true, true, false, false]);
  assert.deepEqual(result.usageCounts, { used: 1, source: 1, unused: 1, unknown: 1 });
});

test("without server storage credentials library still exposes assigned images without claiming a complete inventory", async () => {
  const service = createAssetsService({ assetBaseUrl: "https://example.test/public/bucket", inventory: { scan: async () => { throw Object.assign(new Error("not configured"), { status: 503 }); } }, characters: { listAssetsByGame: async () => [{ slug: "hero", name: "Hero", imagePath: "characters/hero.webp", signatureWeapon: { imagePath: "weapons/hero.webp" } }, { slug: "invalid", imagePath: "../secret" }] } });
  const result = await service.scan("gi");
  assert.equal(result.readOnly, true);
  assert.equal(result.inventoryMode, "references");
  assert.equal(result.assets.length, 2);
  assert.ok(result.assets.every((asset) => asset.usage === "used" && asset.protected));
});

test("manifest indexing reads each manifest once and covers relative and absolute nested references", async () => {
  let downloads = 0;
  const scanner = createManifestReferenceScanner({ url: "https://example.test", bucket: "bucket", key: "key", fetcher: async (_url, options) => {
    if (options.method === "POST") return Response.json([{ id: "file", name: "game.json" }]);
    downloads++;
    return Response.json({ nested: ["used.webp", { image: "https://example.test/storage/v1/object/public/bucket/source.webp" }, "used.webp"] });
  } });
  assert.deepEqual(await scanner.index(["used.webp", "source.webp", "other.webp"]), { "used.webp": ["manifests/game.json"], "source.webp": ["manifests/game.json"], "other.webp": [] });
  assert.equal(downloads, 1);
});

test("inventory lists only image files within the requested game and fails closed on malformed responses", async () => {
  const prefixes = [];
  const fetcher = async (_url, options) => {
    const { prefix } = JSON.parse(options.body); prefixes.push(prefix);
    return Response.json([{ id: "file", name: "one image.webp", metadata: { size: 12 } }, { id: null, name: "directory" }, { id: "bad", name: "../outside.png" }, { id: "text", name: "note.txt" }]);
  };
  const inventory = createStorageInventory({ url: "https://example.test", bucket: "gachaCharacterCounter", key: "key", fetcher });
  const result = await inventory.scan("gi");
  assert.deepEqual(prefixes, ["gi/characters", "gi/equipment", "gi/weapons"]);
  assert.equal(result.assets.length, 3);
  assert.match(result.assets[0].url, /one%20image\.webp$/);
  const invalid = createStorageInventory({ url: "https://example.test", bucket: "gachaCharacterCounter", key: "key", fetcher: async () => Response.json({ error: "bad" }) });
  await assert.rejects(invalid.scan("gi"), { status: 502 });
  await assert.rejects(createStorageInventory({}).scan("gi"), { status: 503 });
});

test("assignment verifies current inventory and revision without changing weapon identity", async () => {
  let doc = { _id: "1", game: "gi", slug: "hero", name: "Hero", revision: 4, signatureWeapon: { slug: "sword", name: "Sword", imagePath: "old.webp" } };
  const paths = [{ kind: "character", ready: true, storagePath: "characters/new.webp" }, { kind: "weapon", ready: true, storagePath: "weapons/new.webp" }, { kind: "weapon", ready: false, storagePath: "weapons/empty.webp" }];
  const service = createAssetsService({ inventory: { scan: async () => ({ assets: paths }) }, characters: { findById: async () => structuredClone(doc), update: async (_id, revision, patch) => { if (revision !== doc.revision) return null; doc = { ...doc, ...patch, revision: revision + 1 }; return structuredClone(doc); } } });
  await assert.rejects(service.assign("1", "gi", { expectedRevision: 3, characterAssetPath: paths[0].storagePath }), { status: 409 });
  await assert.rejects(service.assign("1", "gi", { expectedRevision: 4, characterAssetPath: paths[1].storagePath }), { status: 400 });
  await assert.rejects(service.assign("1", "gi", { expectedRevision: 4, weaponAssetPath: paths[2].storagePath }), { status: 400 });
  const saved = await service.assign("1", "gi", { expectedRevision: 4, characterAssetPath: paths[0].storagePath, weaponAssetPath: paths[1].storagePath });
  assert.equal(saved.signatureWeapon.slug, "sword");
  assert.equal(saved.signatureWeapon.name, "Sword");
  assert.equal(saved.signatureWeapon.imagePath, paths[1].storagePath);
  assert.equal(saved.imagePath, paths[0].storagePath);
  const cleared = await service.assign("1", "gi", { expectedRevision: 5, characterAssetPath: null });
  assert.equal(cleared.imagePath, null);
  assert.equal(cleared.signatureWeapon.imagePath, paths[1].storagePath);
});

test("uploads validate image signatures and create stable, non-overwriting game paths", async () => {
  const calls = [];
  const inventory = createStorageInventory({ url: "https://example.test", bucket: "gachaCharacterCounter", writable: true, key: "sb_secret_test", fetcher: async (url, options) => { calls.push({ url, options }); return new Response("{}", { status: 200 }); } });
  const payload = { kind: "character", type: "image/png", name: "Hình nhân vật.png", data: Buffer.from("89504e470d0a1a0a00000000", "hex").toString("base64") };
  const first = await inventory.upload("gi", payload);
  const second = await inventory.upload("gi", payload);
  assert.equal(first.storagePath, second.storagePath);
  assert.equal(first.storagePath, "gi/characters/hinh-nhan-vat.png");
  assert.equal(calls[0].options.headers["x-upsert"], "false");
  assert.equal(calls[0].options.headers.Authorization, undefined);
  await assert.rejects(inventory.upload("gi", { ...payload, type: "image/jpeg" }), { status: 400 });
  await assert.rejects(inventory.upload("gi", { ...payload, data: "%%%%" }), { status: 400 });
  await assert.rejects(inventory.upload("gi", { ...payload, data: "A".repeat(1398108) }), { status: 400 });
  assert.equal(calls.length, 2);
});

test("asset inventory and assignment require the catalog capability", async () => {
  const secret = "test-session-secret-for-rebuild-only-12345";
  const owner = { username: "hxrmtgenter", role: "admin", sessionVersion: 0 };
  const other = { username: "alice", role: "user", sessionVersion: 0 };
  const users = { findByUsername: async (name) => [owner, other].find((user) => user.username === name) };
  const app = createApp({ users, sessionSecret: secret, assets: { scan: async () => ({ assets: [] }), assign: async () => ({ id: "1" }), upload: async () => ({ storagePath: "test.png" }) } });
  const server = await new Promise((resolve) => { const instance = app.listen(0, "127.0.0.1", () => resolve(instance)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const codec = createSessionCodec({ secret, ttlSeconds: 28800 });
  try {
    assert.equal((await fetch(`${base}/api/admin/assets?game=gi`)).status, 401);
    const otherHeaders = { authorization: `Bearer ${codec.issue(other)}`, "content-type": "application/json" };
    assert.equal((await fetch(`${base}/api/admin/roster-assets/1?game=gi`, { method: "PATCH", headers: otherHeaders, body: "{}" })).status, 403);
    assert.equal((await fetch(`${base}/api/admin/roster-assets/upload?game=gi`, { method: "POST", headers: otherHeaders, body: "{}" })).status, 403);
    assert.equal((await fetch(`${base}/api/admin/assets?game=gi`, { headers: { authorization: `Bearer ${codec.issue(owner)}` } })).status, 200);
  } finally { await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
});

test("target assets use lowercase game folders and refuse legacy writes", async () => {
  const { games, objectPath, targetConfig } = await import("./target.mjs");
  for (const game of games) {
    assert.equal(objectPath(game, "character", "name", "webp"), game + "/characters/name.webp");
    assert.equal(objectPath(game, "weapon", "gear", "jpg"), game + "/equipment/gear.jpg");
  }
  assert.throws(() => objectPath("zzz","weapon","../x","png"));
  assert.equal(targetConfig({}).bucket,"gachaCharacterCounter");
  const legacy = createStorageInventory({ url:"https://example.test",bucket:"GachaCounter",key:"fixture",writable:true,fetcher:()=>assert.fail("must not call Storage") });
  for (const operation of ["upload","remove","replace"]) await assert.rejects(legacy[operation]("gi",{}), {status:403});
});

test("staging rejects production storage and database overrides", async () => {
  const { targetConfig, stagingBucket } = await import("./target.mjs");
  const env = { APP_ENV: "staging", MONGODB_DB: "GachaCounter_staging", SUPABASE_BUCKET: stagingBucket };
  assert.equal(targetConfig(env).bucket, stagingBucket);
  assert.throws(() => targetConfig({ ...env, REBUILD_MONGODB_DB: "GachaCounter" }));
  assert.throws(() => targetConfig({ ...env, SUPABASE_BUCKET: "gachaCharacterCounter" }));
  assert.throws(() => targetConfig({ SUPABASE_BUCKET: stagingBucket }));
});

test("archive includes nested objects outside the active catalog and preserves case", async () => {
  const inventory = createStorageInventory({
    url: "https://example.test", bucket: "gachaCharacterCounter", key: "fixture",
    fetcher: async (url, request) => {
      if (request.method === "POST") return Response.json(JSON.parse(request.body).prefix
        ? [{ id: "1", name: "Mixed Case.webp", metadata: { size: 3 } }]
        : [{ id: null, name: "assets" }]);
      assert.ok(url.endsWith("/assets/Mixed%20Case.webp"));
      return new Response("abc");
    },
  });
  const objects = await inventory.archiveObjects();
  assert.deepEqual(objects, [{ storagePath: "assets/Mixed Case.webp", size: 3 }]);
  assert.equal((await inventory.download(objects[0].storagePath)).toString(), "abc");
  await assert.rejects(inventory.download("../unexpected"), { status: 400 });
});
