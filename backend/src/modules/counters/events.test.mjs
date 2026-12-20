import test from "node:test";
import assert from "node:assert/strict";
import { legacyRows, projectHistory, receiptLifetime } from "./events.mjs";

test("migration preserves pool order beyond the old snapshot limit and marks unknown times", async () => {
  const now = new Date(1000);
  const history = {
    standard: Array(50001).fill("character:a"),
    limited: ["equipment:a", "equipment:b", "equipment:a"],
  };
  const { events, receipts } = legacyRows({ userId: "u", game: "gi", revision: 7, history,
    acknowledgedMutationIds: ["one", "one", "two"] }, now);
  assert.equal(events.length, 4);
  assert.equal(events[0].timestamp, null);
  assert.equal(events[0].delta, 50001);
  assert.deepEqual(await projectHistory(events.reverse()), history);
  assert.equal(receipts.length, 2);
  assert.equal(receipts[0].expiresAt.getTime(), now.getTime() + receiptLifetime);
});

test("undo consumes newest matching pulls and respects selection and reset boundaries", async () => {
  const pull = (entity, delta) => ({ kind: "pull", pool: "limited", entity, delta });
  const rows = [
    pull("a", 9), { kind: "reset" }, pull("a", 3), pull("b", 1), pull("a", 1),
    pull("a", -2), { kind: "selection", entities: ["b"] }, pull("b", 2),
  ];
  assert.deepEqual((await projectHistory(rows.reverse())).limited, ["a", "a", "b", "b"]);
});
