import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../app.mjs";
import { createSessionCodec } from "../auth/sessions.mjs";
import { createRosterRepository, createRosterService, rosterSnapshot } from "./roster.mjs";

function fixture() {
  let docs = [
    { _id: "1", game: "gi", slug: "first", name: "First", active: true, pool: "limited", revision: 1, rosterSelected: true, rosterOrder: 0 },
    { _id: "2", game: "gi", slug: "second", name: "Second", active: true, pool: "standard", revision: 2, rosterSelected: true, rosterOrder: 1 },
    { _id: "3", game: "gi", slug: "hidden", name: "Hidden", active: false, pool: "limited", revision: 1 },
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
  return { service: createRosterService({ repository }), docs: () => docs, commits: () => commits };
}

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
  const owner = { username: "hxrmtgenter", sessionVersion: 0 };
  const other = { username: "alice", role: "admin", sessionVersion: 0 };
  const users = { findByUsername: async (name) => [owner, other].find((user) => user.username === name) };
  const app = createApp({ users, roster: data.service, sessionSecret: secret });
  const server = await new Promise((resolve) => { const instance = app.listen(0, "127.0.0.1", () => resolve(instance)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const codec = createSessionCodec({ secret, ttlSeconds: 28800 });
  try {
    assert.equal((await fetch(`${base}/api/admin/roster?game=gi`)).status, 401);
    assert.equal((await fetch(`${base}/api/admin/roster?game=gi`, { headers: { authorization: `Bearer ${codec.issue(other)}` } })).status, 403);
    const headers = { authorization: `Bearer ${codec.issue(owner)}`, "content-type": "application/json" };
    const read = await fetch(`${base}/api/admin/roster?game=gi`, { headers });
    const roster = await read.json();
    const saved = await fetch(`${base}/api/admin/roster-assets/selection/gi`, { method: "PATCH", headers, body: JSON.stringify({ selected: ["second"], expectedRevision: roster.revision }) });
    assert.equal(saved.status, 200);
    assert.deepEqual((await saved.json()).selected, ["second"]);
  } finally { await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
});
