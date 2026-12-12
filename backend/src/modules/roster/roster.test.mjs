import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../../app.mjs";
import { createSessionCodec } from "../auth/sessions.mjs";
import { createRosterRepository, createRosterService, rosterSnapshot } from "./roster.mjs";

function fixture(options = {}) {
  let docs = [
    { _id: "1", game: "gi", slug: "first", name: "First", active: true, pool: "limited", revision: 1, rosterSelected: true, rosterOrder: 0 },
    { _id: "2", game: "gi", slug: "second", name: "Second", active: true, pool: "standard", revision: 2, rosterSelected: true, rosterOrder: 1 },
    { _id: "3", game: "gi", slug: "hidden", name: "Hidden", active: false, pool: "limited", revision: 1 },
    { _id: "4", game: "gi", slug: "four-star", name: "Four star", rarity: 4, active: true, pool: "standard", revision: 1 },
  ];
  let commits = 0;
  const collection = {
    find: ({ game }) => ({ toArray: async () => structuredClone(docs.filter((doc) => doc.game === game)), sort: () => ({ toArray: async () => structuredClone(docs.filter((doc) => doc.game === game)) }) }),
    async bulkWrite(operations) {
      commits += 1;
      for (const operation of operations) {
        const item = docs.find((doc) => doc._id === operation.updateOne.filter._id);
        Object.assign(item, operation.updateOne.update.$set);
        item.revision += 1;
      }
    },
  };
  const client = { startSession: () => ({ withTransaction: async (callback) => callback(), endSession: async () => {} }) };
  const repository = createRosterRepository({ collection: () => collection }, client);
  return { service: createRosterService({ repository, ...options }), docs: () => docs, commits: () => commits };
}

test("Settings commits equipment edits for removed characters and roster together, with independent weapon objects", async () => {
  const data = fixture();
  const initial = await data.service.get("gi");
  const weapon = { slug: "first-weapon", name: "First weapon", imagePath: "assets/games/genshin-impact/weapons/first.webp" };
  const saved = await data.service.saveSettings("gi", { selected: ["second"], expectedRevision: initial.revision, equipmentChanges: { first: weapon } }, "owner");
  assert.equal(data.commits(), 1);
  assert.deepEqual(saved.selected, ["second"]);
  assert.deepEqual(saved.characters.find((item) => item.slug === "first").signatureWeapon, weapon);
  assert.equal(saved.characters.find((item) => item.slug === "second").signatureWeapon, null);
  await assert.rejects(async () => data.service.saveSettings("gi", { selected: [], expectedRevision: initial.revision, equipmentChanges: { first: null } }, "owner"), { status: 409 });
  assert.equal(data.commits(), 1);
  const cleared = await data.service.saveSettings("gi", { selected: [], expectedRevision: saved.revision, equipmentChanges: { first: null } }, "owner");
  assert.deepEqual(cleared.selected, []);
  assert.equal(cleared.characters.find((item) => item.slug === "first").signatureWeapon, null);
});

test("Settings validates all edits before writing and rejects 4-star selection, missing images and shared equipment codes", async () => {
  const data = fixture();
  const initial = await data.service.get("gi");
  const weapon = { slug: "same", name: "Weapon", imagePath: "assets/weapon.webp" };
  for (const payload of [
    { selected: ["four-star"], equipmentChanges: {} },
    { selected: ["first"], equipmentChanges: { first: { ...weapon, imagePath: "" } } },
    { selected: ["first"], equipmentChanges: { first: { ...weapon, imagePath: "../weapon.webp" } } },
    { selected: ["first"], equipmentChanges: { missing: weapon } },
    { selected: ["first"], equipmentChanges: { "four-star": weapon } },
  ]) await assert.rejects(async () => data.service.saveSettings("gi", { expectedRevision: initial.revision, ...payload }, "owner"), { status: 400 });
  await assert.rejects(async () => data.service.saveSettings("gi", { selected: ["second"], expectedRevision: initial.revision, equipmentChanges: { first: weapon, second: weapon } }, "owner"), { status: 409 });
  assert.equal(data.commits(), 0);
  assert.deepEqual((await data.service.get("gi")).selected, initial.selected);
});

test("Settings rejects unavailable image assets before starting a write", async () => {
  const data = fixture({ validateEquipmentAssets: async () => { throw Object.assign(new Error("invalid image"), { status: 400 }); } });
  const initial = await data.service.get("gi");
  await assert.rejects(async () => data.service.saveSettings("gi", { selected: [], expectedRevision: initial.revision, equipmentChanges: { first: { slug: "weapon", name: "Weapon", imagePath: "not-in-library.webp" } } }, "owner"), { status: 400 });
  assert.equal(data.commits(), 0);
});

test("roster save writes one transaction, preserves order, and rejects stale and unavailable selections", async () => {
  const data = fixture();
  const initial = await data.service.get("genshin");
  assert.deepEqual(initial.selected, ["first", "second"]);
  const saved = await data.service.replace("gi", ["second", "first"], "owner", initial.revision);
  assert.deepEqual(saved.selected, ["second", "first"]);
  assert.deepEqual(saved.standard, ["second"]);
  assert.equal(data.commits(), 1);
  await assert.rejects(data.service.replace("gi", ["first"], "owner", initial.revision), { status: 409 });
  await assert.rejects(data.service.replace("gi", ["hidden"], "owner", saved.revision), { status: 409 });
  await assert.rejects(data.service.replace("gi", ["first", "first"], "owner", saved.revision), { status: 400 });
  assert.equal(data.commits(), 1);
  assert.deepEqual(rosterSnapshot("gi", data.docs()).selected, ["second", "first"]);
});

test("roster endpoints require the catalog capability", async () => {
  const data = fixture();
  const secret = "test-session-secret-for-rebuild-only-12345";
  const owner = { username: "hxrmtgenter", role: "admin", sessionVersion: 0 };
  const other = { username: "alice", role: "user", sessionVersion: 0 };
  const users = { findByUsername: async (name) => [owner, other].find((user) => user.username === name) };
  const app = createApp({ users, roster: data.service, sessionSecret: secret });
  const server = await new Promise((resolve) => { const instance = app.listen(0, "127.0.0.1", () => resolve(instance)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const codec = createSessionCodec({ secret, ttlSeconds: 28800 });
  try {
    assert.equal((await fetch(`${base}/api/admin/roster?game=gi`)).status, 401);
    assert.equal((await fetch(`${base}/api/settings/roster?game=gi`)).status, 401);
    assert.equal((await fetch(`${base}/api/auth/password`, { method: "POST" })).status, 404);
    assert.equal((await fetch(`${base}/api/admin/roster?game=gi`, { headers: { authorization: `Bearer ${codec.issue(other)}` } })).status, 403);
    const headers = { authorization: `Bearer ${codec.issue(owner)}`, "content-type": "application/json" };
    assert.equal((await fetch(`${base}/api/auth/password`, { method: "POST", headers, body: "{}" })).status, 404);
    assert.equal((await fetch(`${base}/api/settings/roster/gi`, { method: "PATCH", headers, body: JSON.stringify({ selected: [] }) })).status, 400);
    const read = await fetch(`${base}/api/admin/roster?game=gi`, { headers });
    const roster = await read.json();
    const saved = await fetch(`${base}/api/admin/roster-assets/selection/gi`, { method: "PATCH", headers, body: JSON.stringify({ selected: ["second"], expectedRevision: roster.revision }) });
    assert.equal(saved.status, 200);
    assert.deepEqual((await saved.json()).selected, ["second"]);
  } finally { await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
});

test("Settings image cleanup requires its own upload receipt; library files and other games cannot be deleted", async () => {
  const secret = "settings-cleanup-secret-for-tests-12345678";
  const owner = { username: "hxrmtgenter", role: "admin", sessionVersion: 0 };
  let removed = 0;
  const assets = {
    scan: async () => ({ assets: [] }),
    upload: async () => ({ storagePath: "assets/games/genshin-impact/weapons/new.webp" }),
    remove: async (_game, path) => { removed += 1; return { deleted: path }; },
  };
  const app = createApp({ users: { findByUsername: async (name) => name === owner.username ? owner : null }, assets, sessionSecret: secret });
  const server = await new Promise((resolve) => { const s = app.listen(0, "127.0.0.1", () => resolve(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const token = createSessionCodec({ secret, ttlSeconds: 28800 }).issue(owner);
  const headers = { authorization: `Bearer ${token}`, "content-type": "application/json" };
  try {
    assert.equal((await fetch(`${base}/api/settings/assets?game=gi`)).status, 401);
    assert.equal((await fetch(`${base}/api/settings/assets/upload?game=gi`, { method: "POST", headers, body: JSON.stringify({ kind: "character" }) })).status, 400);
    const uploaded = await (await fetch(`${base}/api/settings/assets/upload?game=gi`, { method: "POST", headers, body: JSON.stringify({ kind: "weapon" }) })).json();
    assert.equal((await fetch(`${base}/api/settings/assets?game=gi`, { method: "DELETE", headers, body: JSON.stringify({ storagePath: uploaded.storagePath }) })).status, 403);
    assert.equal((await fetch(`${base}/api/settings/assets?game=hsr`, { method: "DELETE", headers, body: JSON.stringify(uploaded) })).status, 403);
    assert.equal((await fetch(`${base}/api/settings/assets?game=gi`, { method: "DELETE", headers, body: JSON.stringify({ ...uploaded, storagePath: "old-library.webp" }) })).status, 403);
    assert.equal(removed, 0);
    assert.equal((await fetch(`${base}/api/settings/assets?game=gi`, { method: "DELETE", headers, body: JSON.stringify(uploaded) })).status, 200);
    assert.equal(removed, 1);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});
