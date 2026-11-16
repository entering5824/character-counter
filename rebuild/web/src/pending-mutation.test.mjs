import test from "node:test";
import assert from "node:assert/strict";
import { ApiError } from "./api.js";
import { readPending, sendMutation } from "./pending-mutation.js";

test("uncertain failures remain scoped and retry with the same mutation ID", async () => {
  const items = new Map();
  const storage = { getItem: (key) => items.get(key) || null, setItem: (key, value) => items.set(key, value), removeItem: (key) => items.delete(key) };
  const item = { owner: "alice", key: "win", delta: 1, clientMutationId: "same-id" };
  const params = { storage, owner: "alice", game: "gi", item };
  await assert.rejects(sendMutation({ ...params, send: async () => { throw new Error("network"); } }), /network/);
  assert.deepEqual(readPending(storage, "alice", "gi"), item);
  assert.equal(readPending(storage, "bob", "gi"), null);
  assert.equal(readPending(storage, "alice", "hsr"), null);
  await assert.rejects(sendMutation({ ...params, item: { ...item, clientMutationId: "new-id" }, send: async () => {} }), /đang chờ/);
  await sendMutation({ ...params, send: async (saved) => { assert.equal(saved.clientMutationId, "same-id"); return { ok: true }; } });
  assert.equal(readPending(storage, "alice", "gi"), null);
  await assert.rejects(sendMutation({ ...params, send: async () => { throw new ApiError("invalid", 400); } }), /invalid/);
  assert.equal(readPending(storage, "alice", "gi"), null);
});

test("a reset is retained after a lost response and can be retried without changing its revision or ID", async () => {
  const items = new Map();
  const storage = { getItem: (key) => items.get(key) || null, setItem: (key, value) => items.set(key, value), removeItem: (key) => items.delete(key) };
  const item = { kind: "reset", owner: "alice", scope: "all", expectedRevision: 7, clientMutationId: "reset-id" };
  const params = { storage, owner: "alice", game: "gi", item };
  await assert.rejects(sendMutation({ ...params, send: async () => { throw new Error("network"); } }));
  assert.deepEqual(readPending(storage, "alice", "gi"), item);
  await assert.rejects(sendMutation({ ...params, send: async () => { throw new ApiError("unauthorized", 401); } }));
  assert.deepEqual(readPending(storage, "alice", "gi"), item);
  await sendMutation({ ...params, send: async (sent) => { assert.deepEqual(sent, item); } });
  assert.equal(readPending(storage, "alice", "gi"), null);
});
