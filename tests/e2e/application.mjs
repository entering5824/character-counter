import { deferred } from "../support/deferred.mjs";
import express from "express";
import { createServer } from "vite";
import { setTimeout as delay } from "node:timers/promises";
import { launchBrowser } from "../support/browser.mjs";

const port = 18787;
const webPort = 15173;
const games = ["gi", "hsr", "ww", "zzz"];
const users = new Map([
  ["hxrmtgenter", { password: "pw-e2e-admin", user: { username: "hxrmtgenter", role: "admin", privateCapabilities: { control: true, settings: true, catalog: true, operations: true, analytics: true } } }],
  ["e2e-user-two", { password: "pw-e2e-user", user: { username: "e2e-user-two", role: "user", privateCapabilities: {} } }],
]);
const tokens = new Map();
const catalogs = new Map();
const states = new Map();
const mappings = new Map();
let tokenSeq = 0;
const app = express();
app.use(express.json());
const authUser = (req) => tokens.get((req.headers.authorization || "").replace(/^Bearer\s+/i, ""));
function stateKey(owner, game) { return `${owner}:${game}`; }
function getState(owner, game) {
  const key = stateKey(owner, game);
  if (!states.has(key)) {
    const chars = [...catalogs.get(game).limited, ...catalogs.get(game).standard];
    states.set(key, { acknowledgedMutationIds: [], selected: chars.map((c) => c.slug), scores: { win: 0, lose: 0, noDoi: 0, noBa: 0, ...Object.fromEntries(chars.map((c) => [c.slug, 0])) }, revision: 1, sharedPool: true, poolRevision: 1, characterEquipment: Object.fromEntries(chars.map((c) => [c.name, c.equipmentId || ""])) });
  }
  return states.get(key);
}
for (const game of games) {
  const prefix = { gi: "Mondstadt", hsr: "Astral", ww: "Rover", zzz: "New Eridu" }[game];
  const hero = (name, suffix, poolType) => ({ game, name: `${prefix} ${name}`, slug: `${game}-${suffix}`, image: `/api/e2e-image/${game}-${suffix}.svg`, poolType, active: true, sortOrder: 1, equipmentId: `${game}-weapon-${suffix}`, equipment: { name: `${name} weapon`, slug: `${game}-weapon-${suffix}`, image: `/api/e2e-image/${game}-weapon-${suffix}.svg` } });
  catalogs.set(game, { limited: [hero("Limited", "limited", "limited")], standard: [hero("Standard", "standard", "standard")], weapons: ["limited", "standard", "alt"].map((suffix) => ({ name: `${prefix} Weapon ${suffix}`, slug: `${game}-weapon-${suffix}`, image: `/api/e2e-image/${game}-weapon-${suffix}.svg` })) });
  mappings.set(game, { [`${prefix} Limited`]: `${game}-weapon-limited`, [`${prefix} Standard`]: `${game}-weapon-standard` });
}
app.get("/api/e2e-image/:id.svg", (_req, res) => res.type("image/svg+xml").send(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" fill="#28334a"/><circle cx="48" cy="42" r="24" fill="#a9c9ff"/><text x="48" y="82" text-anchor="middle" font-size="12" fill="white">E2E</text></svg>`));
app.post("/api/auth/login", (req, res) => {
  const entry = users.get(String(req.body?.username || "").toLowerCase());
  if (!entry || entry.password !== req.body?.password) return res.status(401).json({ error: "invalid_credentials" });
  const token = `e2e-token-${++tokenSeq}`; tokens.set(token, entry.user); res.json({ token, user: entry.user });
});
app.get("/api/auth/session", (req, res) => { const user = authUser(req); return user ? res.json({ user }) : res.status(401).json({ error: "unauthorized" }); });
app.post("/api/auth/logout", (_req, res) => res.status(204).end());
app.get("/api/characters", (req, res) => res.json(catalogs.get(req.query.game) || { limited: [], standard: [], weapons: [] }));
app.get("/api/state", (req, res) => {
  const game = req.headers["x-game"] || "gi";
  const owner = authUser(req)?.username || req.headers["x-owner"];
  if (!owner || !games.includes(game)) return res.status(401).json({ authenticated: false });
  const s = getState(owner, game);
  res.json({ authenticated: Boolean(authUser(req)), owner, poolOwner: "hxrmtgenter", main: { ...s, updatedAt: new Date().toISOString(), poolUpdatedAt: new Date().toISOString(), equipmentRevision: 1, equipmentUpdatedAt: new Date().toISOString(), characterWEngines: s.characterEquipment }, count: { win: s.scores.win, lose: s.scores.lose, x2: s.scores.noDoi, x3: s.scores.noBa, text: "" } });
});
app.patch("/api/main", (req, res) => { const user = authUser(req); if (!user) return res.status(401).json({ error: "unauthorized" }); const game = req.headers["x-game"] || "gi"; const s = getState(user.username, game); if (Array.isArray(req.body?.selected)) { if (req.body.expectedPoolRevision !== s.poolRevision) return res.status(409).json({ error: "roster changed" }); s.selected = req.body.selected; s.poolRevision++; } Object.assign(s.scores, req.body?.scores || {}); s.revision++; res.json({ ok: true, main: s, poolRevision: s.poolRevision }); });
app.post("/api/counters/mutate", (req, res) => { const user = authUser(req); if (!user) return res.status(401).json({ error: "unauthorized" }); const game = req.headers["x-game"] || "gi"; const s = getState(user.username, game); const m = req.body || {}; const key = m.key || m.counter || m.target; if (m.clientMutationId && s.acknowledgedMutationIds.includes(m.clientMutationId)) return res.json({ ok: true, revision: s.revision, scores: s.scores }); if (m.clientMutationId) s.acknowledgedMutationIds.push(m.clientMutationId); if (key) s.scores[key] = Math.max(0, (Number(s.scores[key]) || 0) + (Number(m.delta) || 0)); s.revision++; res.json({ ok: true, revision: s.revision, scores: s.scores }); });
app.post("/api/counters/reset", (req, res) => { const user = authUser(req); if (!user) return res.status(401).json({ error: "unauthorized" }); const game = req.headers["x-game"] || "gi"; const s = getState(user.username, game); const { scope, expectedRevision } = req.body || {}; if (s.revision !== expectedRevision) return res.status(409).json({ error: "counter changed" }); for (const key of Object.keys(s.scores)) if (scope === "all" || (scope === "selection" ? req.body.keys.includes(key) : ["win", "lose", "noDoi", "noBa"].includes(key))) s.scores[key] = 0; s.revision++; res.json({ ok: true, revision: s.revision }); });
app.get("/api/admin/equipment-links", (req, res) => { const game = req.headers["x-game"] || "gi"; res.json({ game, mapping: mappings.get(game), revision: 1, updatedAt: new Date().toISOString() }); });
app.patch("/api/admin/equipment-links", (req, res) => { const game = req.headers["x-game"] || "gi"; const mapping = mappings.get(game); for (const op of req.body?.operations || []) { const name = op.name || op.character || op.key; if (name) mapping[name] = op.value ?? op.equipmentId ?? ""; } res.json({ game, mapping, revision: 2, updatedAt: new Date().toISOString() }); });
app.get("/api/admin/roster-assets", (req, res) => { const game = req.query.game || req.headers["x-game"] || "gi"; const c = catalogs.get(game); res.json({ game, characters: [...c.limited, ...c.standard], weapons: c.weapons, sync: { status: "idle", lastSyncAt: new Date().toISOString(), history: [] }, assets: [] }); });
const adminFixtureCharacters = (game) => [...catalogs.get(game).limited, ...catalogs.get(game).standard].map((item, index) => ({ ...item, id: item.slug, pool: item.poolType, order: index, revision: 1, rarity: 5, image: index === 0 ? null : "/missing-admin-image.png" }));
app.get("/api/settings/characters", (req, res) => res.json({ items: adminFixtureCharacters(req.query.game || "gi"), nextCursor: null }));
app.get("/api/admin/roster", (req, res) => { const characters = adminFixtureCharacters(req.query.game || "gi"); res.json({ characters, selected: characters.map((item) => item.slug), revision: 1 }); });
app.get("/api/admin/ops/records", (_req,res) => res.json({ bucket:"gachaCharacterCounter", objects:0, missing:[], counts:{ users:2, characters:8, scores:1 }, rows:[{ id:"test", owner:null, game:"gi", counter:"default", summary:{win:1}, characters:["old"], equipment:[] }] }));
app.get("/api/admin/assets", (_req,res) => res.json({assets:[],issues:[],readOnly:true}));
app.use((req, res) => res.status(404).json({ error: "fixture_route_not_implemented", path: req.path }));

const server = await new Promise((resolve) => { const s = app.listen(port, "127.0.0.1", () => resolve(s)); });
let vite;
let browser;
/** @type {Array<{test?: string, type?: string, [key: string]: unknown}>} */
const results = [];
try {
  vite = await createServer({
    configFile: "frontend/vite.config.js",
    server: {
      host: "127.0.0.1", port: webPort, strictPort: true, hmr: false,
      proxy: { "/api": { target: `http://127.0.0.1:${port}`, changeOrigin: true } },
    },
  });
  await vite.listen();
  browser = await launchBrowser();
  const context = await browser.newContext({ serviceWorkers: "block" });
  await context.route("**/*", route => new URL(route.request().url()).origin === `http://127.0.0.1:${webPort}` ? route.continue() : route.abort());
  const page = await context.newPage();
  async function auditContrast(selectors, label) {
    const screenshot = await page.screenshot();
    const failures = await page.evaluate(async ({ selectors, data }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width; canvas.height = image.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(image, 0, 0);
      const toLinear = (value) => { const x = value / 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; };
      const luminance = (rgb) => .2126 * toLinear(rgb[0]) + .7152 * toLinear(rgb[1]) + .0722 * toLinear(rgb[2]);
      const failures = [];
      for (const node of document.querySelectorAll(selectors)) {
        const rect = node.getBoundingClientRect();
        const style = getComputedStyle(node);
        if (!node.textContent.trim() || style.visibility === 'hidden' || !rect.width || !rect.height || rect.left < 0 || rect.top < 0 || rect.right > innerWidth || rect.bottom > innerHeight || node.closest(':disabled')) continue;
        const color = style.color.match(/[\d.]+/g)?.map(Number);
        if (!color || color.length < 3) continue;
        if (style.color.startsWith('color(srgb ')) for (let i = 0; i < 3; i++) color[i] *= 255;
        const points = [[.03,.08],[.15,.08],[.3,.08],[.5,.08],[.7,.08],[.85,.08],[.97,.08],[.03,.92],[.15,.92],[.3,.92],[.5,.92],[.7,.92],[.85,.92],[.97,.92]];
        const samples = points.map(([x, y]) => [...ctx.getImageData(Math.max(0, Math.min(canvas.width - 1, Math.round((rect.left + rect.width * x) * devicePixelRatio))), Math.max(0, Math.min(canvas.height - 1, Math.round((rect.top + rect.height * y) * devicePixelRatio))), 1, 1).data].slice(0, 3));
        samples.sort((a, b) => luminance(a) - luminance(b));
        // Edge pixels can include antialiased glyphs in short badges; sample
        // the far end of the brightness distribution for the underlying fill.
        const median = samples[Math.floor(samples.length / 2)];
        const background = luminance(color.slice(0, 3)) > luminance(median) ? samples[1] : samples[samples.length - 2];
        const alpha = color[3] ?? 1;
        const foreground = color.slice(0, 3).map((channel, index) => channel * alpha + background[index] * (1 - alpha));
        const a = luminance(foreground), b = luminance(background);
        const ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
        const large = parseFloat(style.fontSize) >= 24 || (parseFloat(style.fontSize) >= 18.66 && Number.parseInt(style.fontWeight, 10) >= 700);
        if (ratio < (large ? 3 : 4.5)) failures.push({ text: node.textContent.trim().slice(0, 45), className: String(node.className), ratio: Number(ratio.toFixed(2)), background, foreground: color.slice(0, 3) });
      }
      return failures;
    }, { selectors, data: screenshot.toString('base64') });
    if (failures.length) throw new Error(`${label}: sampled text contrast below target: ${JSON.stringify(failures.slice(0, 8))}`);
  }
  await page.addInitScript(() => {
    for (const user of ["hxrmtgenter", "e2e-user-two"]) localStorage.setItem(`obs-onboarding:v2-single-pool:${user}`, "complete");
  });
  page.setDefaultTimeout(12000);
  page.setDefaultNavigationTimeout(30000);
  page.on("pageerror", (e) => results.push({ type: "pageerror", error: e.message }));
  await page.goto(`http://127.0.0.1:${webPort}/login`, { waitUntil: "domcontentloaded" });
  await page.getByLabel("Tên đăng nhập").fill("hxrmtgenter");
  await page.locator("#login-password").fill("pw-e2e-admin");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page.waitForURL("**/");
  const onboardingDone = page.getByRole("button", { name: "Vào trang chủ", exact: true });
  if (await onboardingDone.count()) await onboardingDone.click();
  await page.keyboard.press("Escape").catch(() => {});
  await page.waitForTimeout(300);
  for (const label of ["Bắt đầu", "Đã hiểu", "Bỏ qua", "Đóng"]) {
    const button = page.getByRole("button", { name: label, exact: true }).first();
    if (await button.count()) { await button.click().catch(() => {}); await page.waitForTimeout(150); }
  }
  results.push({ test: "login admin", status: "pass" });
  if (!process.env.CC_QA_VIEWS_ONLY) {
  const obsScopeCheck = await page.evaluate(async () => {
    const { fetchState } = await import("/src/shared/api/stateApi.js");
    const tokenBefore = JSON.parse(localStorage.getItem("authUser") || "{}").token;
    const state = await fetchState("gi", "obs", { owner: "e2e-user-two" });
    return { owner: state.owner, authenticated: state.authenticated, tokenPreserved: JSON.parse(localStorage.getItem("authUser") || "{}").token === tokenBefore };
  });
  if (obsScopeCheck.owner !== "e2e-user-two" || obsScopeCheck.authenticated || !obsScopeCheck.tokenPreserved) throw new Error(`OBS owner scope was not isolated: ${JSON.stringify(obsScopeCheck)}`);
  results.push({ test: "OBS owner scope does not use or clear dashboard login", status: "pass" });
  const otherTab = await page.context().newPage();
  await otherTab.goto(`http://127.0.0.1:${webPort}/login`, { waitUntil: "domcontentloaded" });
  const queueScope = { owner: "e2e-cross-tab", game: "gi" };
  await page.evaluate(async (scope) => { const queue = await import("/src/features/dashboard/counterMutationQueue.js"); queue.writeCounterMutationQueue(scope, []); }, queueScope);
  await Promise.all([page, otherTab].map((tab, tabIndex) => tab.evaluate(async ({ scope, tabIndex }) => {
    const queue = await import("/src/features/dashboard/counterMutationQueue.js");
    queue.enqueueCounterMutations(scope, Array.from({ length: 50 }, (_, index) => ({ key: "win", delta: 1, clientMutationId: `tab${tabIndex}-${index}` })));
  }, { scope: queueScope, tabIndex })));
  async function waitForQueue(size) {
    for (let i = 0; i < 100; i++) {
      const counts = await Promise.all([page, otherTab].map(tab => tab.evaluate(async scope => (await import("/src/features/dashboard/counterMutationQueue.js")).readCounterMutationQueue(scope).length, queueScope)));
      if (counts.every(count => count === size)) return;
      await delay(100);
    }
    throw Error("Queue did not converge to " + size);
  }
  await waitForQueue(100);
  const pendingAcrossTabs = await page.evaluate(async (scope) => (await import("/src/features/dashboard/counterMutationQueue.js")).readCounterMutationQueue(scope).map((item) => item.clientMutationId), queueScope);
  if (pendingAcrossTabs.length !== 100) {
    const expected = Array.from({ length: 50 }, (_, index) => [`tab0-${index}`, `tab1-${index}`]).flat();
    const missing = expected.filter((id) => !pendingAcrossTabs.includes(id));
    throw new Error(`concurrent tabs lost mutations: ${pendingAcrossTabs.length}/100; missing=${missing.join(",")}`);
  }
  for (let tabIndex = 0; tabIndex < 2; tabIndex += 1) if (pendingAcrossTabs.filter((id) => id.startsWith(`tab${tabIndex}-`)).some((id, index) => id !== `tab${tabIndex}-${index}`)) throw new Error(`tab ${tabIndex} mutation order changed`);
  await Promise.all([page, otherTab].map((tab, tabIndex) => tab.evaluate(async ({ scope, tabIndex }) => {
    const queue = await import("/src/features/dashboard/counterMutationQueue.js");
    for (let index = 0; index < 50; index += 1) queue.removeCounterMutation(scope, `tab${tabIndex}-${index}`);
  }, { scope: queueScope, tabIndex })));
  await waitForQueue(0);
  const remainingAcrossTabs = await page.evaluate(async (scope) => (await import("/src/features/dashboard/counterMutationQueue.js")).readCounterMutationQueue(scope).map((item) => item.clientMutationId), queueScope);
  if (remainingAcrossTabs.length !== 0) throw new Error(`concurrent acknowledgements left ${remainingAcrossTabs.length} mutations: ${remainingAcrossTabs.join(",")}`);
  const legacyQueueCheck = await page.evaluate(async () => {
    const queue = await import("/src/features/dashboard/counterMutationQueue.js");
    const scope = { owner: "e2e-legacy", game: "gi" };
    const oldKey = "cc:counter-mutations:e2e-legacy:gi";
    queue.writeCounterMutationQueue(scope, []);
    localStorage.setItem(oldKey, JSON.stringify([{ clientMutationId: "legacy-a", key: "win", delta: 1 }, { clientMutationId: "legacy-b", key: "win", delta: 1 }]));
    queue.removeCounterMutation(scope, "legacy-a");
    queue.enqueueCounterMutations(scope, [{ clientMutationId: "new-a", key: "win", delta: -1 }]);
    const ids = queue.readCounterMutationQueue(scope).map((item) => item.clientMutationId);
    const originalRetained = JSON.parse(localStorage.getItem(oldKey)).length === 2;
    queue.writeCounterMutationQueue(scope, []);
    return { ids, originalRetained };
  });
  if (!legacyQueueCheck.originalRetained || legacyQueueCheck.ids.join(",") !== "legacy-b,new-a") throw new Error(`legacy queue migration failed: ${JSON.stringify(legacyQueueCheck)}`);
  await otherTab.close();
  results.push({ test: "two tabs preserve independent queued mutations and acknowledgements", status: "pass" });
  // Reproduce a switch away and back while a write and an older read overlap.
  // Hold the POST, capture a stale GET, then apply the POST before releasing it.
  const waitForGate = (gate, label) => Promise.race([gate.promise, delay(12_000).then(() => { throw new Error(`Timed out waiting for ${label}`); })]);
  const postHeld = deferred();
  const releasePost = deferred();
  const readHeld = deferred();
  const releaseRead = deferred();
  let holdWrite = true;
  let holdRead = false;
  await page.route("**/api/counters/mutate", async (route) => {
    if (holdWrite) { holdWrite = false; postHeld.resolve(); await releasePost.promise; }
    await route.continue();
  });
  await page.route("**/api/state*", async (route) => {
    if (holdRead && route.request().headers()["x-game"] === "gi") {
      holdRead = false;
      const response = await route.fetch();
      readHeld.resolve();
      await releaseRead.promise;
      await route.fulfill({ response });
    } else await route.continue();
  });
  const gameSwitcher = page.getByLabel("Chọn game");
  await gameSwitcher.selectOption("gi");
  await page.getByRole("button", { name: /Tăng (Win|Thắng)/i }).first().waitFor();
  await page.waitForTimeout(500);
  const beforeRace = getState("hxrmtgenter", "gi").scores.win;
  await page.getByRole("button", { name: /Tăng (Win|Thắng)/i }).first().click();
  await waitForGate(postHeld, "held counter mutation");
  await gameSwitcher.selectOption("hsr");
  holdRead = true;
  await gameSwitcher.selectOption("gi");
  await waitForGate(readHeld, "stale state response");
  releasePost.resolve();
  for (let attempt = 0; attempt < 50 && getState("hxrmtgenter", "gi").scores.win !== beforeRace + 1; attempt++) await delay(100);
  if (getState("hxrmtgenter", "gi").scores.win !== beforeRace + 1) throw new Error("race fixture mutation did not reach server");
  releaseRead.resolve();
  await page.waitForFunction((expected) => Number(document.querySelector('.cc-main-counter-card--win .cc-counter-value')?.textContent?.trim()) === expected, beforeRace + 1);
  await page.waitForTimeout(500);
  const displayedAfterRace = Number(await page.locator('.cc-main-counter-card--win .cc-counter-value').textContent());
  if (displayedAfterRace !== beforeRace + 1) throw new Error(`stale hydration changed Dashboard to ${displayedAfterRace}`);
  await page.unroute("**/api/counters/mutate");
  await page.unroute("**/api/state*");
  results.push({ test: "switch game during write and stale read", status: "pass" });
  let lostResponseCommitted = false;
  const loseResponse = async (route) => {
    await route.fetch();
    lostResponseCommitted = true;
    await route.abort("failed");
  };
  await page.route("**/api/counters/mutate", loseResponse);
  const beforeLostResponse = getState("hxrmtgenter", "gi").scores.win;
  await page.getByRole("button", { name: /Tăng (Win|Thắng)/i }).first().click();
  for (let i = 0; i < 100 && !lostResponseCommitted; i += 1) await delay(50);
  if (!lostResponseCommitted) throw new Error("lost-response fixture did not commit");
  await page.unroute("**/api/counters/mutate", loseResponse);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction((expected) => Number(document.querySelector('.cc-main-counter-card--win .cc-counter-value')?.textContent?.trim()) === expected, beforeLostResponse + 1);
  await page.waitForFunction(async () => {
    const { readCounterMutationQueue } = await import("/src/features/dashboard/counterMutationQueue.js");
    return readCounterMutationQueue({ owner: "hxrmtgenter", game: "gi" }).length === 0;
  });
  if (getState("hxrmtgenter", "gi").scores.win !== beforeLostResponse + 1) throw new Error("lost response caused duplicate mutation");
  results.push({ test: "committed mutation with lost response is reconciled after reload", status: "pass" });
  const rejectMutation = (route) => route.fulfill({ status: 503, json: { error: "temporarily unavailable" } });
  await page.route("**/api/counters/mutate", rejectMutation);
  const beforeRetry = getState("hxrmtgenter", "gi").scores.win;
  await page.getByRole("button", { name: /Tăng (Win|Thắng)/i }).first().click();
  await page.getByText("Chưa đồng bộ với OBS").waitFor();
  if (getState("hxrmtgenter", "gi").scores.win !== beforeRetry) throw new Error("failed write unexpectedly changed server score");
  await page.unroute("**/api/counters/mutate", rejectMutation);
  await page.getByRole("button", { name: "Thử đồng bộ lại" }).click();
  await page.waitForTimeout(600);
  if (getState("hxrmtgenter", "gi").scores.win !== beforeRetry + 1) throw new Error("retry did not apply queued mutation exactly once");
  await page.getByText("Chưa đồng bộ với OBS").waitFor({ state: "hidden" });
  results.push({ test: "failed sync warns and retries queued mutation once", status: "pass" });
  const beforeOffline = getState("hxrmtgenter", "gi").scores.win;
  await page.context().setOffline(true);
  await page.getByRole("button", { name: /Tăng (Win|Thắng)/i }).first().click();
  await page.getByText("Chưa đồng bộ với OBS").waitFor();
  if (getState("hxrmtgenter", "gi").scores.win !== beforeOffline) throw new Error("offline mutation reached the server unexpectedly");
  await page.context().setOffline(false);
  for (let i = 0; i < 100 && getState("hxrmtgenter", "gi").scores.win !== beforeOffline + 1; i += 1) await delay(100);
  if (getState("hxrmtgenter", "gi").scores.win !== beforeOffline + 1) throw new Error("offline mutation did not sync after reconnecting");
  results.push({ test: "offline mutation reconnects and syncs once", status: "pass" });
  const queueCount = await page.evaluate(async () => {
    const { enqueueCounterMutations, readCounterMutationQueue, writeCounterMutationQueue } = await import("/src/features/dashboard/counterMutationQueue.js");
    const scope = { owner: "e2e-queue-cap-check", game: "gi" };
    writeCounterMutationQueue(scope, []);
    enqueueCounterMutations(scope, Array.from({ length: 650 }, () => ({ key: "win", delta: 1 })));
    const count = readCounterMutationQueue(scope).length;
    writeCounterMutationQueue(scope, []);
    return count;
  });
  if (queueCount !== 650) throw new Error(`pending queue lost mutations: ${queueCount}/650`);
  const beforeBurst = getState("hxrmtgenter", "gi").scores.win;
  await page.getByRole("button", { name: /Tăng (Win|Thắng)/i }).first().evaluate((button) => { if (!(button instanceof HTMLButtonElement)) throw Error("Expected button"); for (let i = 0; i < 20; i++) button.click(); });
  for (let attempt = 0; attempt < 100 && getState("hxrmtgenter", "gi").scores.win !== beforeBurst + 20; attempt++) await delay(100);
  if (getState("hxrmtgenter", "gi").scores.win !== beforeBurst + 20) throw new Error("rapid mutations did not all reach the server");
  await page.goto(`http://127.0.0.1:${webPort}/obs/gi?owner=hxrmtgenter&animate=0`);
  await page.waitForFunction((expected) => Number(document.querySelector('svg.obs-widget text[data-stat=win]')?.textContent?.trim()) === expected, beforeBurst + 20);
  results.push({ test: "650 pending mutations and rapid Dashboard-to-OBS updates", status: "pass" });
  // Exercise direct entry and all three reset levels against the fixture.
  const giState = getState("hxrmtgenter", "gi");
  giState.scores["eq:hidden-weapon"] = 7;
  giState.revision++;
  await page.goto(`http://127.0.0.1:${webPort}/`);
  await page.getByLabel("Chọn game").selectOption("gi");
  const limitedCard = page.locator('.cc-home-module--limited .cc-home-character-card').first();
  const standardCard = page.locator('.cc-home-module--standard .cc-home-character-card').first();
  await limitedCard.waitFor();
  const editCounter = async (card, index, value) => {
    await card.locator('.cc-counter-value').nth(index).click();
    const input = card.locator('input[type="number"]');
    await input.fill(String(value));
    await input.press("Enter");
  };
  await editCounter(limitedCard, 0, 3);
  await editCounter(limitedCard, 1, 2);
  await editCounter(standardCard, 0, 4);
  for (let attempt = 0; attempt < 80 && (giState.scores['gi-limited'] !== 3 || giState.scores['eq:gi-weapon-limited'] !== 2 || giState.scores['gi-standard'] !== 4); attempt++) await delay(100);
  if (giState.scores['gi-limited'] !== 3 || giState.scores['eq:gi-weapon-limited'] !== 2 || giState.scores['gi-standard'] !== 4) throw new Error("direct counter entry did not persist");
  const obsPage = await context.newPage();
  await obsPage.goto(`http://127.0.0.1:${webPort}/obs/gi?owner=hxrmtgenter&animate=0`);
  const obsCharacterCount = obsPage.locator('.obs-limited .live-value').first();
  await obsCharacterCount.waitFor();
  await obsPage.waitForFunction(() => document.querySelector('.obs-limited .live-value')?.textContent.trim() === '3');
  await limitedCard.getByRole("button", { name: /Đặt lại bộ đếm của/ }).click();
  let dialog = page.getByRole("dialog");
  if (!/2 bộ đếm sẽ về 0/.test(await dialog.innerText())) throw new Error("individual reset scope is inaccurate");
  await dialog.getByRole("button", { name: "Giữ nguyên" }).click();
  if (giState.scores['gi-limited'] !== 3) throw new Error("cancelled reset changed a counter");
  await limitedCard.getByRole("button", { name: /Đặt lại bộ đếm của/ }).click();
  await dialog.getByRole("button", { name: "Đặt lại", exact: true }).click();
  await obsPage.waitForFunction(() => document.querySelector('.obs-limited .live-value')?.textContent.trim() === '0', null, { timeout: 15000 });
  await obsPage.close();
  results.push({ test: "character reset reaches an already-open OBS overlay", status: "pass" });
  await gameSwitcher.selectOption("hsr");
  if (await page.getByRole("button", { name: "Hoàn tác", exact: true }).count()) throw new Error("reset undo from GI appeared in HSR");
  await gameSwitcher.selectOption("gi");
  await page.getByRole("button", { name: "Hoàn tác", exact: true }).waitFor();
  const winBeforeUndo = giState.scores.win;
  await page.getByRole("button", { name: /Tăng (Win|Thắng)/i }).first().click();
  await page.getByRole("button", { name: "Hoàn tác", exact: true }).click();
  for (let attempt = 0; attempt < 100 && (giState.scores['gi-limited'] !== 3 || giState.scores['eq:gi-weapon-limited'] !== 2 || giState.scores.win !== winBeforeUndo + 1); attempt++) await delay(100);
  if (giState.scores['gi-limited'] !== 3 || giState.scores['eq:gi-weapon-limited'] !== 2 || giState.scores.win !== winBeforeUndo + 1) throw new Error("reset undo changed unrelated edits or failed to restore the reset counters");
  await page.locator('.cc-home-module--limited .cc-home-panel-reset').click();
  if (!/2 bộ đếm sẽ về 0/.test(await dialog.innerText())) throw new Error("group reset scope includes hidden equipment");
  await dialog.getByRole("button", { name: "Đặt lại", exact: true }).click();
  for (let attempt = 0; attempt < 80 && (giState.scores['gi-limited'] !== 0 || giState.scores['eq:gi-weapon-limited'] !== 0); attempt++) await delay(100);
  if (giState.scores['eq:hidden-weapon'] !== 7 || giState.scores['gi-standard'] !== 4) throw new Error("group reset changed an unrelated counter");
  await page.locator(".cc-main-reset-trigger").click();
  await page.evaluate(() => { Object.defineProperty(crypto, "randomUUID", { configurable: true, value: undefined }); });
  await page.getByRole("button", { name: "Đặt lại tất cả", exact: true }).click();
  await dialog.getByRole("button", { name: "Đặt lại", exact: true }).click();
  for (let attempt = 0; attempt < 80 && (giState.scores.win !== 0 || giState.scores['gi-standard'] !== 0 || giState.scores['eq:hidden-weapon'] !== 0); attempt++) await delay(100);
  if (giState.scores.win !== 0 || giState.scores['gi-standard'] !== 0 || giState.scores['eq:hidden-weapon'] !== 0) throw new Error("all reset did not include all counters");
  await page.evaluate(() => { delete crypto.randomUUID; });
  results.push({ test: "direct entry, individual/group/all resets and scoped undo", status: "pass" });
  }
  for (const game of games) {
    await page.goto(`http://127.0.0.1:${webPort}/`);
    const homeButton = page.getByRole("button", { name: "Vào trang chủ", exact: true });
    if (await homeButton.count()) await homeButton.click();
    const switcher = page.getByLabel("Chọn game");
    await switcher.waitFor();
    await switcher.selectOption(game);
    await page.waitForFunction(() => [...document.images].some((image) => image.complete && image.naturalWidth > 0));
    const imgs = await page.locator("img").evaluateAll((els) => els.map(/** @param {HTMLImageElement} e */ (e) => ({ alt: e.alt, loaded: e.complete && e.naturalWidth > 0, src: e.currentSrc })));
    if (!imgs.some((i) => i.loaded)) throw new Error(`${game}: no loaded catalog images; ${JSON.stringify(imgs)}`);
    await auditContrast('.cc-main-total span, .cc-main-counter-card__label, .cc-character-card__pool-badge, .cc-equipment-slot__tag, .cc-equipment-slot__name', `${game} Dashboard`);
    const invalidTargets = await page.locator('.cc-home-shell .cc-score-stepper button:not(:disabled)').evaluateAll((buttons) => buttons.flatMap((button) => {
      const rect = button.getBoundingClientRect();
      const stepper = button.closest('.cc-score-stepper').getBoundingClientRect();
      const compactCard = Boolean(button.closest('.cc-character-card, .cc-score-stepper.cc-counter--compact'));
      const minimumWidth = compactCard ? 28 : 44;
      const minimumHeight = compactCard ? 32 : 44;
      const fits = rect.left >= stepper.left && rect.right <= stepper.right;
      return fits && rect.width >= minimumWidth && rect.height >= minimumHeight ? [] : [{ width: rect.width, height: rect.height, fits, html: button.outerHTML.slice(0, 250) }];
    }));
    if (!process.env.CC_QA_GAME && invalidTargets.length) throw new Error(`${game}: counter controls clipped or below their minimum size: ${JSON.stringify(invalidTargets)}`);
    const previousWin = getState("hxrmtgenter", game).scores.win;
    const winPlus = page.getByRole("button", { name: /Tăng (Win|Thắng)/i }).first();
    if (await winPlus.count()) await winPlus.click(); else await page.getByRole("button", { name: /Win.*tăng|Tăng.*Win/i }).first().click();
    for (let attempt = 0; attempt < 40 && getState("hxrmtgenter", game).scores.win !== previousWin + 1; attempt++) await delay(100);
    if (getState("hxrmtgenter", game).scores.win !== previousWin + 1) throw new Error(`${game}: counter update did not reach the fixture`);
    await page.goto(`http://127.0.0.1:${webPort}/obs/${game}?owner=hxrmtgenter&animate=1`);
    await page.locator("svg.obs-widget .obs-limited").first().waitFor();
    const motion = page.locator("svg.obs-widget .obs-limited .obs-motion").first();
    const effect = { gi: "obs-drift", hsr: "obs-prism-pass", zzz: "obs-tear", ww: "obs-ripple" }[game];
    await page.emulateMedia({ reducedMotion: "no-preference" });
    if (!await motion.evaluate((node, name) => node.getAnimations({ subtree: true }).some(a => a instanceof CSSAnimation && a.animationName === name), effect)) {
      throw new Error(`${game}: missing portrait animation`);
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    if (await motion.isVisible()) throw new Error(`${game}: motion visible with reduced motion`);
    await page.emulateMedia({ reducedMotion: null });
    await page.waitForTimeout(500);
    const obs = await page.locator(".obs-widget").getAttribute("data-connection-state");
    await auditContrast('.stat__label, .stat__value, .obs-count-badge, .obs-decision-signal, .obs-next-outcome, .obs-link-state:not(.is-live)', `${game} OBS`);
    const obsImages = await page.locator("svg.obs-widget image").evaluateAll((els) => Promise.all(els.map(async e => { const image = new Image(); image.src = /** @type {SVGImageElement} */ (e).href.baseVal; return image.decode().then(() => image.naturalWidth > 0, () => false); })));
    if (!obsImages.some(Boolean)) throw new Error(`${game}: OBS has no loaded images`);
    results.push({ test: `${game} Dashboard/catalog/images/counter/OBS`, status: "pass", images: imgs.filter((i) => i.loaded).length, obsImages: obsImages.filter(Boolean).length, obs });
  }
  for (const game of games) {
    if (process.env.CC_QA_GAME && process.env.CC_QA_GAME !== game) continue;
    const originalCatalog = catalogs.get(game);
    const originalState = getState("hxrmtgenter", game);
    for (const distribution of ["limited", "mixed"]) {
      if (process.env.CC_QA_POOL && process.env.CC_QA_POOL !== distribution) continue;
    for (const count of [2, 4, 10, 32]) {
      if (process.env.CC_QA_COUNT && Number(process.env.CC_QA_COUNT) !== count) continue;
      const imageData = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="32" height="32"%3E%3Crect width="32" height="32" fill="%2378a"/%3E%3C/svg%3E';
      const characters = Array.from({ length: count }, (_, i) => ({ game, name: `Roster ${i + 1}`, slug: `roster-${i + 1}`, image: i === 0 ? null : i === 1 ? "/missing-image.png" : imageData, poolType: distribution === "mixed" && i % 4 === 0 ? "standard" : "limited", active: true, sortOrder: i, equipment: i % 2 ? { name: `Weapon ${i}`, slug: `weapon-${i}`, image: i === 3 ? null : imageData } : null }));
      catalogs.set(game, { limited: characters.filter((item) => item.poolType === "limited"), standard: characters.filter((item) => item.poolType === "standard"), weapons: characters.map((item) => item.equipment).filter(Boolean) });
      states.set(stateKey("hxrmtgenter", game), { ...originalState, selected: characters.map((item) => item.slug), scores: { ...originalState.scores, ...Object.fromEntries(characters.map((item, index) => [item.slug, [0, 9, 99, 999][index % 4]])) }, revision: originalState.revision + count });
      await page.goto(`http://127.0.0.1:${webPort}/`);
      await page.getByLabel("Chọn game").selectOption(game);
      await page.waitForFunction((expected) => document.querySelectorAll('.cc-home-character-card').length === expected, count);
      if (await page.locator('.cc-equipment-slot--empty').count() !== characters.filter((item) => item.poolType === 'limited' && !item.equipment).length) throw new Error(`${game}/${distribution}/${count}: missing equipment state not rendered`);
      if (!(await page.locator('.cc-character-card__portrait:not(:has(img)) .cc-character-card__art--placeholder').count())) throw new Error(`${game}/${count}: missing portrait placeholder not rendered`);
      await page.waitForFunction(() => Boolean(document.querySelector('.cc-home-character-card img[data-asset-state="error"]')));
      // The synthetic fixtures use loading="lazy" and can remain below the
      // browser's lazy-load threshold in a short roster. Eager-load one known
      // valid fixture image so this check tests decoding, not viewport distance.
      await page.locator('.cc-home-character-card img[data-original-src^="data:"]').last().evaluate((image) => { /** @type {HTMLImageElement} */ (image).loading = "eager"; });
      await page.waitForFunction(() => Boolean(document.querySelector('.cc-home-character-card img[data-asset-state="loaded"]')));
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.setViewportSize({ width: 390, height: 844 });
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error(`${game}/${count}: mobile Dashboard overflows horizontally`);
      if (process.env.CC_QA_OUTPUT && game === "zzz" && count === 4) await page.screenshot({ path: `${process.env.CC_QA_OUTPUT}/dashboard-zzz-4-mobile.png` });
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto(`http://127.0.0.1:${webPort}/obs/${game}?owner=hxrmtgenter&animate=0`);
      await page.waitForFunction((expected) => Number(document.querySelector('.obs-widget')?.getAttribute('data-roster-count')) === expected, count);
      if (await page.locator('.obs-motion:visible').count()) throw new Error(`${game}: motion visible with animate=0`);
      for (const viewport of [{ width: 480, height: 270 }, { width: 920, height: 518 }, { width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
        await page.setViewportSize(viewport);
        const layout = await page.locator("svg.obs-widget").evaluate(svg => {
          const cards = [...svg.querySelectorAll(".obs-limited")];
          const stats = [...svg.querySelectorAll("text[data-stat]")];
          const bounds = svg.getBoundingClientRect();
          const visible = node => {
            const box = node.getBoundingClientRect();
            return box.width > 0 && box.height > 0 && box.left >= bounds.left-1 && box.right <= bounds.right+1 && box.top >= bounds.top-1 && box.bottom <= bounds.bottom+1;
          };
          const labels = [...svg.querySelectorAll(".live-value")];
          const overlap = stats.some((node,i) => i && node.getBoundingClientRect().left < stats[i-1].getBoundingClientRect().right);
          return { cards: cards.length, stats: stats.map(node => node.getAttribute("data-stat")).join(","), visible: labels.every(visible), overlap, counters: cards.map(card => card.querySelectorAll(".live-value").length) };
        });
        const limited = characters.filter(c => c.poolType === "limited");
        if (layout.cards !== limited.length || layout.stats !== "win,lose,rate,noDoi,noBa" || !layout.visible || layout.overlap || limited.some((c,i) => layout.counters[i] < (c.equipment ? 2 : 1))) throw Error(game + " SVG layout mismatch " + JSON.stringify(layout));
        if (game === "zzz" && distribution === "mixed" && count === 32 && viewport.width === 480) {
          const displayedBeforeOutage = Number(await page.locator('svg.obs-widget text[data-stat=win]').textContent());
          let offline = true;
          const intercept = async (route) => {
            if (offline && route.request().headers()["x-view"] === "obs") await route.abort("failed");
            else await route.continue();
          };
          await page.route("**/api/state", intercept);
          await page.locator('.obs-widget[data-connection-state="stale"]').waitFor({ timeout: 15_000 });
          if (Number(await page.locator('svg.obs-widget text[data-stat=win]').textContent()) !== displayedBeforeOutage) throw new Error("OBS lost its last valid score during outage");
          const warning = page.locator('svg.obs-widget[data-connection-state=stale] text').filter({hasText:/HOLD/i}).first();
          if (!await warning.isVisible()) throw new Error("OBS stale warning is hidden in compact layout");
          const warningSize = await warning.evaluate((node) => Number.parseFloat(getComputedStyle(node).fontSize));
          if (warningSize < 12) throw new Error(`OBS stale warning is too small: ${warningSize}px`);
          const state = getState("hxrmtgenter", game);
          state.scores.win += 1; state.revision += 1;
          offline = false;
          await page.locator('.obs-widget[data-connection-state="live"]').waitFor({ timeout: 15_000 });
          await page.waitForFunction((expected) => Number(document.querySelector('svg.obs-widget text[data-stat=win]')?.textContent?.trim()) === expected, state.scores.win);
          await page.unroute("**/api/state", intercept);
          results.push({ test: "OBS retains state offline and recovers updated score", status: "pass" });
        }
      }
      await page.setViewportSize({ width: 1280, height: 720 });
      results.push({ test: `${game}: ${count} ${distribution} characters and missing assets`, status: "pass" });
    }
    }
    catalogs.set(game, originalCatalog);
    states.set(stateKey("hxrmtgenter", game), originalState);
  }
  await page.goto(`http://127.0.0.1:${webPort}/admin/gi/characters`);
  await page.locator('.admin-grid .admin-card').first().waitFor();
  const topnav = page.locator('.admin-topnav');
  for (const label of ["Nhân vật", "Import", "Roster", "Tổng quan", "Thư viện ảnh", "Bộ đếm", "Sao lưu", "Kiểm tra dữ liệu", "Hệ thống", "Cài đặt"]) if (!(await topnav.getByRole("button", { name: label, exact: true }).count())) throw new Error(`Admin top navigation missing ${label}`);
  if ((await page.locator('.admin-topnav__game select').inputValue()) !== "gi") throw new Error("Admin game selector did not follow the route");
  await page.waitForFunction(() => Boolean(document.querySelector('.admin-grid img[data-asset-state="fallback"]')) && Boolean(document.querySelector('.admin-grid img[data-asset-state="error"]')));
  await auditContrast('.admin-topnav .admin-nav-button, .admin-page-title p, .roster-subtitle, .roster-row strong', 'Admin');
  const orderBeforeGrid = await page.evaluate(() => Boolean(document.querySelector('.catalog-order-controls')?.compareDocumentPosition(document.querySelector('.admin-grid')) & Node.DOCUMENT_POSITION_FOLLOWING));
  if (!orderBeforeGrid) throw new Error("Admin order controls are not before the catalog grid");
  await page.locator('.admin-grid .admin-card').first().click();
  await page.getByRole("heading", { name: /Chỉnh sửa nhân vật/ }).waitFor();
  if (!new URL(page.url()).pathname.match(/^\/admin\/gi\/characters\//)) throw new Error("Admin profile has no distinct route");
  await page.getByRole("button", { name: "← Danh sách nhân vật" }).click();
  await topnav.getByRole("button", { name: "Roster", exact: true }).click();
  await page.getByRole("heading", { name: "Đội hình Home & OBS" }).waitFor();
  if (await page.getByRole("button", { name: /Chỉnh ảnh/ }).count()) throw new Error("Roster contains catalog actions");
  await topnav.getByRole("button", { name: "Nhân vật", exact: true }).click();
  await topnav.getByRole("button", { name: "Import", exact: true }).click();
  await page.getByRole("heading", { name: /Import nhân vật/ }).waitFor();
  await page.getByRole("button", { name: "← Danh sách nhân vật" }).click();
  for (const game of games) {
    await page.goto(`http://127.0.0.1:${webPort}/admin/${game}/characters`);
    await page.getByRole("heading", { name: "Quản lý nhân vật" }).waitFor();
    if ((await page.locator('.admin-topnav__game select').inputValue()) !== game) throw new Error(`Admin game route did not reload for ${game}`);
  }
  for (const [view,label] of [["assets","Bucket trống"],["scores","Chưa rõ chủ sở hữu"],["integrity","Chưa rõ chủ sở hữu"],["health","MongoDB đã kết nối"],["backup","Kho ảnh đích"]]) {
    await page.goto("http://127.0.0.1:" + webPort + "/admin/gi/" + view);
    await page.getByText(label).first().waitFor({timeout:5000});
  }
  await page.goto(`http://127.0.0.1:${webPort}/admin/accounts`);
  await page.getByRole("heading", { name: "Quản trị" }).waitFor();
  await page.goto(`http://127.0.0.1:${webPort}/admin.html?game=gi&view=catalog`);
  if (!new URL(page.url()).pathname.endsWith("/admin.html") || await page.locator('.admin-topnav').count()) throw new Error("Legacy admin.html still opens the Admin workspace");
  results.push({ test: "Integrated Admin routes, workspace navigation, profile and legacy URL behavior", status: "pass" });
  await page.goto(`http://127.0.0.1:${webPort}/`);
  await page.getByRole("button", { name: "Mở menu tài khoản hxrmtgenter" }).click();
  await page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
  await page.waitForURL("**/login");
  const secondOnboardingDone = page.getByRole("button", { name: "Vào trang chủ", exact: true });
  if (await secondOnboardingDone.count()) await secondOnboardingDone.click();
  await page.getByLabel("Tên đăng nhập").fill("e2e-user-two");
  await page.locator("#login-password").fill("pw-e2e-user");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page.waitForURL("**/");
  const session = await page.evaluate(() => JSON.parse(localStorage.getItem("authUser") || "{}"));
  if (session.username !== "e2e-user-two") throw new Error("account switch/login did not persist second account");
  results.push({ test: "logout/account switch/login second user", status: "pass", username: session.username });
  if (results.some((result) => result.type === "pageerror")) throw new Error("Browser reported a page error");
  console.log(JSON.stringify({ mode: "local in-memory API fixture; no MongoDB/Supabase writes", results }, null, 2));
} catch (error) {
  console.error(JSON.stringify({ mode: "local in-memory API fixture; no MongoDB/Supabase writes", results, error: error.stack }, null, 2));
  process.exitCode = 1;
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
  await vite?.close();
}
