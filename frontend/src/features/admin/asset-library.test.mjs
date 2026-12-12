import test from "node:test";
import assert from "node:assert/strict";
import { assetUsage, filterLibrary } from "./asset-library.js";

const assets = [
  { storagePath: "game/weapons/used.webp", kind: "weapon", ready: true, referenceCount: 1, assignedTo: [{ characterName: "Raiden" }] },
  { storagePath: "game/weapons/source.webp", kind: "weapon", ready: true, manifestChecked: true, manifestReferences: ["manifests/game.json"] },
  { storagePath: "game/weapons/unused.webp", kind: "weapon", ready: true, manifestChecked: true },
  { storagePath: "game/weapons/new.webp", kind: "weapon", ready: true },
  { storagePath: "game/characters/hero.webp", kind: "character", ready: true, referenceCount: 1 },
  { storagePath: "game/weapons/empty.webp", kind: "weapon", ready: false, referenceCount: 1 },
];

test("asset picker defaults to used images and never labels unchecked or manifest images as unused", () => {
  assert.deepEqual(filterLibrary(assets, { kind: "weapon" }).map((asset) => asset.storagePath), [assets[0].storagePath]);
  assert.deepEqual(filterLibrary(assets, { kind: "weapon", scope: "unused" }).map((asset) => asset.storagePath), [assets[2].storagePath]);
  assert.equal(assetUsage(assets[1]), "source");
  assert.equal(assetUsage(assets[3]), "unknown");
});

test("asset picker searches character names and isolates newly uploaded images", () => {
  assert.equal(filterLibrary(assets, { kind: "weapon", query: "raiden" }).length, 1);
  assert.equal(filterLibrary(assets, { kind: "weapon", scope: "source", query: "source" }).length, 1);
  assert.deepEqual(filterLibrary(assets, { scope: "new", newPaths: [assets[3].storagePath] }), [assets[3]]);
  assert.equal(filterLibrary(assets, { kind: "weapon", scope: "all" }).length, 4);
});
