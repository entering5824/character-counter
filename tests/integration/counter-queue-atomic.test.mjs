import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

test("multi-counter writes are atomic and can be acknowledged in order", async () => {
  const server = await createServer({ configFile: "frontend/vite.config.js", server: { middlewareMode: true, hmr: false } });
  const storage = Object.create(null);
  Object.defineProperties(storage, {
    getItem: { value: (key) => storage[key] ?? null },
    setItem: { configurable: true, value: (key, value) => { storage[key] = String(value); } },
    removeItem: { value: (key) => { delete storage[key]; } },
  });
  const previousStorage = globalThis.localStorage;
  globalThis.localStorage = storage;
  try {
    const queue = await server.ssrLoadModule("/src/features/dashboard/counterMutationQueue.js");
    const scope = { owner: "atomic-test", game: "zzz" };
    const additions = [{ key: "win", delta: 1, clientMutationId: "first" }, { key: "lose", delta: 2, clientMutationId: "second" }];
    Object.defineProperty(storage, "setItem", { configurable: true, value: () => { throw new Error("quota"); } });
    assert.throws(() => queue.enqueueCounterMutations(scope, additions));
    assert.deepEqual(queue.readCounterMutationQueue(scope), []);
    Object.defineProperty(storage, "setItem", { configurable: true, value: (key, value) => { storage[key] = String(value); } });
    queue.enqueueCounterMutations(scope, additions);
    queue.enqueueCounterMutations(scope, [{ key: "win", delta: 1, clientMutationId: "third" }]);
    assert.deepEqual(queue.readCounterMutationQueue(scope).map((item) => item.clientMutationId), ["first", "second", "third"]);
    queue.removeCounterMutation(scope, "first");
    assert.deepEqual(queue.readCounterMutationQueue(scope).map((item) => item.clientMutationId), ["second", "third"]);
    queue.removeCounterMutation(scope, "second");
    queue.removeCounterMutation(scope, "third");
    assert.deepEqual(queue.readCounterMutationQueue(scope), []);
  } finally {
    if (previousStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = previousStorage;
    await server.close();
  }
});
