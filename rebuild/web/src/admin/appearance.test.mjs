import test from "node:test";
import assert from "node:assert/strict";
import { readAppearance, writeAppearance } from "./appearance.js";

test("admin appearance preferences stay isolated from the existing Dashboard settings", () => {
  const data = new Map([["cc:appearance:gi", JSON.stringify({ mode: "game", density: "spacious" })], ["rebuild:admin-appearance:gi", JSON.stringify({ mode: "neutral", density: "compact", extra: 1 })]]);
  const storage = { getItem: (key) => data.get(key), setItem: (key, value) => data.set(key, value) };
  assert.deepEqual(readAppearance(storage, "gi"), { mode: "neutral", density: "compact" });
  assert.deepEqual(readAppearance(storage, "zzz"), { mode: "game", density: "comfortable" });
  writeAppearance(storage, "gi", { mode: "game", density: "spacious" });
  assert.deepEqual(JSON.parse(data.get("rebuild:admin-appearance:gi")), { mode: "game", density: "spacious", extra: 1 });
  assert.deepEqual(JSON.parse(data.get("cc:appearance:gi")), { mode: "game", density: "spacious" });
  assert.throws(() => writeAppearance(storage, "unknown", { mode: "game", density: "compact" }));
});
