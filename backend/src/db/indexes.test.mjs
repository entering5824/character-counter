import test from "node:test";
import assert from "node:assert/strict";
import { ensureIndex, ensureRuntimeIndexes } from "./indexes.mjs";

test("reuses a unique index with the same key and options even when its name differs", async () => {
  let created = 0;
  const collection = {
    listIndexes: () => ({ toArray: async () => [{ name: "uniq_scores_user_game_counter", key: { userId: 1, game: 1, counterId: 1 }, unique: true }] }),
    createIndex: async () => { created += 1; },
  };
  assert.equal(await ensureIndex(collection, { userId: 1, game: 1, counterId: 1 }, { unique: true }), "uniq_scores_user_game_counter");
  assert.equal(created, 0);
});

test("creates missing indexes and rejects same-key indexes with incompatible options", async () => {
  let created = 0;
  const missing = { listIndexes: () => ({ toArray: async () => [] }), createIndex: async () => { created += 1; return "username_1"; } };
  assert.equal(await ensureIndex(missing, { username: 1 }, { unique: true }), "username_1");
  assert.equal(created, 1);
  const conflicting = { listIndexes: () => ({ toArray: async () => [{ name: "scores_non_unique", key: { userId: 1, game: 1, counterId: 1 }, unique: false }] }), createIndex: async () => { throw new Error("must not attempt a conflicting create"); } };
  await assert.rejects(ensureIndex(conflicting, { userId: 1, game: 1, counterId: 1 }, { unique: true }), /incompatible options/);
});

test("startup checks each required index without requiring a MongoDB connection in the test", async () => {
  const checked = [];
  const created = [];
  const db = { collection: (name) => ({ listIndexes: () => ({ toArray: async () => { checked.push(name); return [{ name: `${name}_matching`, key: name === "scores" ? { userId: 1, game: 1, counterId: 1 } : name === "characters" ? { game: 1, slug: 1 } : { username: 1 }, unique: true }]; } }), createIndex: async (key, options) => created.push({ name, key, options }) }) };
  await ensureRuntimeIndexes(db);
  assert.deepEqual(checked.slice(-3), ["scores", "characters", "users"]);
  assert.deepEqual(created.map(i => i.name), ["pull_events", "pull_events", "pull_events", "mutation_receipts", "mutation_receipts", "mutation_receipts"]);
  assert.equal(created[0].options.unique, true);
  assert.equal(created[3].options.unique, true);
  assert.deepEqual(created.at(-1).options, { expireAfterSeconds: 0 });
});
