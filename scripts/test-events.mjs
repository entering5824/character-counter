import assert from "node:assert/strict";
import {
  createEventLogger,
  createObsViewLogger,
  getScoreDeltas,
  haveSameSelection,
} from "../server/events.mjs";

assert.deepEqual(
  getScoreDeltas(
    { win: 2, Grace: 1, standardHistory: ["Grace"] },
    { win: 5, Grace: 0, standardHistory: [] },
  ),
  [{ key: "win", delta: 3 }, { key: "Grace", delta: -1 }],
);
assert.equal(haveSameSelection(["Grace", "Rina"], ["Grace", "Rina"]), true);
assert.equal(haveSameSelection(["Grace", "Rina"], ["Rina", "Grace"]), false);

const inserted = [];
const logEvent = createEventLogger({
  async insertOne(document) {
    inserted.push(document);
  },
});
logEvent({ owner: "alice", poolId: "default", game: "zzz" }, "login", { role: "streamer" });
await new Promise((resolve) => setTimeout(resolve, 0));
assert.equal(inserted.length, 1);
assert.equal(inserted[0].type, "login");
assert.equal(inserted[0].owner, "alice");
assert.ok(inserted[0].ts instanceof Date);
assert.equal(Object.prototype.hasOwnProperty.call(inserted[0].meta, "password"), false);

let currentTime = 1_000;
const obsEvents = [];
const logObsView = createObsViewLogger(
  (scope, type) => obsEvents.push({ owner: scope.owner, type }),
  { windowMs: 300_000, now: () => currentTime },
);
const scope = { owner: "alice", poolId: "default", game: "zzz" };
assert.equal(logObsView(scope), true);
assert.equal(logObsView(scope), false);
currentTime += 299_999;
assert.equal(logObsView(scope), false);
currentTime += 1;
assert.equal(logObsView(scope), true);
assert.equal(obsEvents.length, 2);

console.log("[test-events] all assertions passed");
