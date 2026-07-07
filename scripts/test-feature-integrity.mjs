import assert from "node:assert/strict";
import { createAssetFallback } from "../src/lib/assets.js";
import {
  OBS_PRESET_MARKETPLACE,
  exportObsPresetPack,
  mergeObsPresetLists,
  normalizeObsPreset,
  parseObsPresetPack,
  validateObsPreset,
} from "../src/lib/obsPresets.js";
import {
  sanitizeMarketplacePreset,
  sanitizeMarketplaceReview,
  sanitizeModerationPatch,
  sanitizeObsPresetForServer,
  sanitizeStreamSessionForServer,
} from "../server/feature-sanitize.mjs";
import { BACKUP_CONFIRM_PHRASE, BACKUP_VERSION, documentsToCsv, validateBackupPayload } from "../server/ops.mjs";
import { buildObsPath } from "../src/lib/obsUrl.js";
import { fetchState } from "../src/lib/stateApi.js";
import { exportCounterData, parseCounterImport, summarizeStreamSession } from "../src/lib/localFeatures.js";

globalThis.localStorage = {
  data: new Map(),
  getItem(key) { return this.data.get(key) ?? null; },
  setItem(key, value) { this.data.set(key, String(value)); },
  removeItem(key) { this.data.delete(key); },
};
globalThis.sessionStorage = globalThis.localStorage;

const preset = normalizeObsPreset({ name: "Main", mode: "sidebar", theme: "glass", scale: "1.2", gap: "16", title: "PULL", credit: "Entering" });
assert.equal(preset.mode, "sidebar");
assert.equal(preset.theme, "glass");
assert.deepEqual(validateObsPreset(preset), []);
assert.ok(OBS_PRESET_MARKETPLACE.length >= 4);
assert.equal(mergeObsPresetLists([{ id: "a", name: "Old" }], [{ id: "a", name: "New" }])[0].name, "New");

const pack = exportObsPresetPack({ owner: "alice", gameId: "zzz" }, [preset]);
assert.equal(parseObsPresetPack(JSON.stringify(pack))[0].name, "Main");

const obsPath = buildObsPath("zzz", { owner: "alice" }, preset);
assert.match(obsPath, /theme=glass/);
assert.match(obsPath, /title=PULL/);
assert.match(obsPath, /credit=Entering/);

localStorage.setItem("authUser", JSON.stringify({ username: "alice", role: "admin", token: "session-token" }));
const originalFetch = globalThis.fetch;
let obsRequestHeaders = null;
globalThis.fetch = async (_url, options) => {
  obsRequestHeaders = options.headers;
  return { ok: true, status: 200, json: async () => ({ authenticated: true, main: {}, count: {} }) };
};
await fetchState("zzz", "obs", { owner: "alice" });
globalThis.fetch = originalFetch;
assert.equal(obsRequestHeaders["x-owner"], "alice");
assert.equal(obsRequestHeaders.Authorization, "Bearer session-token");
assert.ok(localStorage.getItem("authUser"), "OBS reads must preserve the active login session");

const exported = exportCounterData({ owner: "alice", gameId: "zzz" }, {
  selected: ["Grace"],
  scores: { Grace: 2, win: 1 },
  history: [],
  sessions: [],
});
const imported = parseCounterImport(JSON.stringify(exported), "zzz");
assert.deepEqual(imported.selected, ["Grace"]);
assert.equal(imported.scores.Grace, 2);

const sessionSummary = summarizeStreamSession({ startedAt: "2026-07-01T00:00:00.000Z", endedAt: "2026-07-01T01:00:00.000Z", startScores: { win: 1, Alice: 2 } }, { win: 3, Alice: 5 });
assert.equal(sessionSummary.durationMs, 3_600_000);
assert.equal(sessionSummary.totalDelta, 5);

assert.match(createAssetFallback("Alice"), /^data:image\/svg\+xml/);

const serverPreset = sanitizeObsPresetForServer({ id: "main", name: " Main ", scale: "9", tags: ["one", "two"] });
assert.equal(serverPreset.id, "main");
assert.equal(serverPreset.scale, "2");
assert.deepEqual(serverPreset.tags, ["one", "two"]);
const marketplacePreset = sanitizeMarketplacePreset({ ...serverPreset, status: "pending" }, "admin");
assert.equal(marketplacePreset.status, "pending");
assert.equal(marketplacePreset.author, "admin");
const review = sanitizeMarketplaceReview({ status: "published", reviewNote: "ok" }, "admin");
assert.equal(review.status, "published");
assert.equal(review.reviewedBy, "admin");
const moderationPatch = sanitizeModerationPatch({ status: "limited", moderationNote: "note" });
assert.equal(moderationPatch.status, "limited");
assert.equal(sanitizeModerationPatch({ status: "bad" }).status, "active");
const serverSession = sanitizeStreamSessionForServer({ id: "s1", startedAt: "2026-07-01T00:00:00.000Z", endedAt: "2026-07-01T01:00:00.000Z", startScores: { win: 1 }, endScores: { win: 4 } });
assert.equal(serverSession.summary.totalDelta, 3);

const backupValidation = validateBackupPayload({
  version: BACKUP_VERSION,
  data: { mainStates: [], countSummaries: [], equipmentLinks: [], obsPresets: [], obsMarketplace: [], streamSessions: [] },
});
assert.equal(backupValidation.ok, true);
assert.equal(BACKUP_CONFIRM_PHRASE, "RESTORE_CHARACTER_COUNTER");
const csv = documentsToCsv([{ ts: "2026-07-01", owner: "alice", meta: { kind: "backup" } }]);
assert.match(csv, /owner/);
assert.match(csv, /backup/);
console.log("[test-feature-integrity] all assertions passed");
