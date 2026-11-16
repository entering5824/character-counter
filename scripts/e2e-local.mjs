import express from "express";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";

const port = 18787;
const webPort = 15173;
const games = ["gi", "hsr", "ww", "zzz"];
const users = new Map([
  ["hxrmtgenter", { password: "pw-e2e-admin", user: { username: "hxrmtgenter", role: "admin", privateCapabilities: { control: true, settings: true, catalog: true } } }],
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
    states.set(key, { selected: chars.map((c) => c.slug), scores: { win: 0, lose: 0, noDoi: 0, noBa: 0, ...Object.fromEntries(chars.map((c) => [c.slug, 0])) }, revision: 1, acknowledgedMutationIds: [], sharedPool: true, poolRevision: 1, characterEquipment: Object.fromEntries(chars.map((c) => [c.name, c.equipmentId || ""])) });
  }
  return states.get(key);
}
for (const game of games) {
  const prefix = { gi: "Mondstadt", hsr: "Astral", ww: "Rover", zzz: "New Eridu" }[game];
  const hero = (name, suffix, poolType) => ({ game, name: `${prefix} ${name}`, slug: `${game}-${suffix}`, image: `/e2e-image/${game}-${suffix}.svg`, poolType, active: true, sortOrder: 1, equipmentId: `${game}-weapon-${suffix}`, equipment: { name: `${name} weapon`, slug: `${game}-weapon-${suffix}`, image: `/e2e-image/${game}-weapon-${suffix}.svg` } });
  catalogs.set(game, { limited: [hero("Limited", "limited", "limited")], standard: [hero("Standard", "standard", "standard")], weapons: ["limited", "standard", "alt"].map((suffix) => ({ name: `${prefix} Weapon ${suffix}`, slug: `${game}-weapon-${suffix}`, image: `/e2e-image/${game}-weapon-${suffix}.svg` })) });
  mappings.set(game, { [`${prefix} Limited`]: `${game}-weapon-limited`, [`${prefix} Standard`]: `${game}-weapon-standard` });
}
app.get("/e2e-image/:id.svg", (_req, res) => res.type("image/svg+xml").send(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" fill="#28334a"/><circle cx="48" cy="42" r="24" fill="#a9c9ff"/><text x="48" y="82" text-anchor="middle" font-size="12" fill="white">E2E</text></svg>`));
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
  const owner = req.headers["x-owner"] || authUser(req)?.username;
  if (!owner || !games.includes(game)) return res.status(401).json({ authenticated: false });
  const s = getState(owner, game);
  res.json({ authenticated: Boolean(authUser(req)) || req.headers["x-view"] === "obs", owner, poolOwner: "hxrmtgenter", main: { ...s, updatedAt: new Date().toISOString(), poolUpdatedAt: new Date().toISOString(), equipmentRevision: 1, equipmentUpdatedAt: new Date().toISOString(), characterWEngines: s.characterEquipment }, count: { win: s.scores.win, lose: s.scores.lose, x2: s.scores.noDoi, x3: s.scores.noBa, text: "" } });
});
app.patch("/api/main", (req, res) => { const user = authUser(req); if (!user) return res.status(401).json({ error: "unauthorized" }); const game = req.headers["x-game"] || "gi"; const s = getState(user.username, game); if (Array.isArray(req.body?.selected)) s.selected = req.body.selected; Object.assign(s.scores, req.body?.scores || {}); s.revision++; res.json({ ok: true, main: s }); });
app.post("/api/counters/mutate", (req, res) => { const user = authUser(req); if (!user) return res.status(401).json({ error: "unauthorized" }); const game = req.headers["x-game"] || "gi"; const s = getState(user.username, game); const m = req.body || {}; const id = m.clientMutationId || m.mutationId || m.id; if (id && s.acknowledgedMutationIds.includes(id)) return res.json({ ok: true, duplicate: true }); const key = m.key || m.counter || m.target; if (key) s.scores[key] = Math.max(0, (Number(s.scores[key]) || 0) + (Number(m.delta) || 0)); if (id) s.acknowledgedMutationIds.push(id); s.revision++; res.json({ ok: true, revision: s.revision, scores: s.scores }); });
app.get("/api/admin/equipment-links", (req, res) => { const game = req.headers["x-game"] || "gi"; res.json({ game, mapping: mappings.get(game), revision: 1, updatedAt: new Date().toISOString() }); });
app.patch("/api/admin/equipment-links", (req, res) => { const game = req.headers["x-game"] || "gi"; const mapping = mappings.get(game); for (const op of req.body?.operations || []) { const name = op.name || op.character || op.key; if (name) mapping[name] = op.value ?? op.equipmentId ?? ""; } res.json({ game, mapping, revision: 2, updatedAt: new Date().toISOString() }); });
app.get("/api/admin/roster-assets", (req, res) => { const game = req.query.game || req.headers["x-game"] || "gi"; const c = catalogs.get(game); res.json({ game, characters: [...c.limited, ...c.standard], weapons: c.weapons, sync: { status: "idle", lastSyncAt: new Date().toISOString(), history: [] }, assets: [] }); });
const adminFixtureCharacters = (game) => [...catalogs.get(game).limited, ...catalogs.get(game).standard].map((item, index) => ({ ...item, id: item.slug, pool: item.poolType, order: index, revision: 1, rarity: 5, image: index === 0 ? null : "/missing-admin-image.png" }));
app.get("/api/settings/characters", (req, res) => res.json({ items: adminFixtureCharacters(req.query.game || "gi"), nextCursor: null }));
app.get("/api/admin/roster", (req, res) => { const characters = adminFixtureCharacters(req.query.game || "gi"); res.json({ characters, selected: characters.map((item) => item.slug), revision: 1 }); });
app.get("/api/admin/assets", (_req, res) => res.json({ assets: [] }));
app.use((req, res) => res.status(404).json({ error: "fixture_route_not_implemented", path: req.path }));

const server = await new Promise((resolve) => { const s = app.listen(port, "127.0.0.1", () => resolve(s)); });
const vite = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", String(webPort), "--strictPort"], { stdio: "ignore", windowsHide: true, env: { ...process.env, VITE_DEV_API_TARGET: `http://127.0.0.1:${port}` } });
let browser;
const results = [];
try {
  let ready = false;
  for (let i = 0; i < 80; i++) { try { const r = await fetch(`http://127.0.0.1:${webPort}/`); if (r.ok) { ready = true; break; } } catch {} await delay(250); }
  if (!ready) throw new Error(`Vite did not start on localhost:${webPort}`);
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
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
  // Reproduce a switch away and back while a write and an older read overlap.
  // Hold the POST, capture a stale GET, then apply the POST before releasing it.
  const deferred = () => { let resolve; const promise = new Promise((done) => { resolve = done; }); return { promise, resolve }; };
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
  await page.route("**/api/state", async (route) => {
    if (holdRead && route.request().headers()["x-game"] === "gi") {
      holdRead = false;
      const response = await route.fetch();
      readHeld.resolve();
      await releaseRead.promise;
      await route.fulfill({ response });
    } else await route.continue();
  });
  const gameSwitcher = page.getByRole("group", { name: "Chọn game" });
  await gameSwitcher.locator('button[title="Genshin Impact"]').click();
  await page.getByRole("button", { name: "Tăng Win" }).first().waitFor();
  await page.waitForTimeout(500);
  const beforeRace = getState("hxrmtgenter", "gi").scores.win;
  await page.getByRole("button", { name: "Tăng Win" }).first().click();
  await waitForGate(postHeld, "held counter mutation");
  await gameSwitcher.locator('button[title="Honkai: Star Rail"]').click();
  holdRead = true;
  await gameSwitcher.locator('button[title="Genshin Impact"]').click();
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
  await page.unroute("**/api/state");
  results.push({ test: "switch game during write and stale read", status: "pass" });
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
  await page.getByRole("button", { name: "Tăng Win" }).first().evaluate((button) => { for (let i = 0; i < 20; i++) button.click(); });
  for (let attempt = 0; attempt < 100 && getState("hxrmtgenter", "gi").scores.win !== beforeBurst + 20; attempt++) await delay(100);
  if (getState("hxrmtgenter", "gi").scores.win !== beforeBurst + 20) throw new Error("rapid mutations did not all reach the server");
  await page.goto(`http://127.0.0.1:${webPort}/obs/gi?owner=hxrmtgenter&animate=0`);
  await page.waitForFunction((expected) => Number(document.querySelector('.stat.win .stat__value')?.textContent?.trim()) === expected, beforeBurst + 20);
  results.push({ test: "650 pending mutations and rapid Dashboard-to-OBS updates", status: "pass" });
  // Exercise direct entry and all three reset levels against the fixture.
  const giState = getState("hxrmtgenter", "gi");
  giState.scores["eq:hidden-weapon"] = 7;
  giState.revision++;
  await page.goto(`http://127.0.0.1:${webPort}/`);
  await page.getByRole("group", { name: "Chọn game" }).locator('button[title="Genshin Impact"]').click();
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
  await limitedCard.getByRole("button", { name: "Đặt lại", exact: true }).click();
  let dialog = page.getByRole("dialog");
  if (!/Có 2 trên tổng số 2 bộ đếm/.test(await dialog.innerText())) throw new Error("individual reset scope is inaccurate");
  await dialog.getByRole("button", { name: "Giữ nguyên" }).click();
  if (giState.scores['gi-limited'] !== 3) throw new Error("cancelled reset changed a counter");
  await limitedCard.getByRole("button", { name: "Đặt lại", exact: true }).click();
  await dialog.getByRole("button", { name: "Đặt lại", exact: true }).click();
  await gameSwitcher.locator('button[title="Honkai: Star Rail"]').click();
  if (await page.getByRole("button", { name: "Hoàn tác", exact: true }).count()) throw new Error("reset undo from GI appeared in HSR");
  await gameSwitcher.locator('button[title="Genshin Impact"]').click();
  await page.getByRole("button", { name: "Hoàn tác", exact: true }).waitFor();
  const winBeforeUndo = giState.scores.win;
  await page.getByRole("button", { name: "Tăng Win" }).first().click();
  await page.getByRole("button", { name: "Hoàn tác", exact: true }).click();
  for (let attempt = 0; attempt < 100 && (giState.scores['gi-limited'] !== 3 || giState.scores['eq:gi-weapon-limited'] !== 2 || giState.scores.win !== winBeforeUndo + 1); attempt++) await delay(100);
  if (giState.scores['gi-limited'] !== 3 || giState.scores['eq:gi-weapon-limited'] !== 2 || giState.scores.win !== winBeforeUndo + 1) throw new Error("reset undo changed unrelated edits or failed to restore the reset counters");
  await page.locator('.cc-home-module--limited .cc-home-panel-reset').click();
  if (!/Có 2 trên tổng số 2 bộ đếm/.test(await dialog.innerText())) throw new Error("group reset scope includes hidden equipment");
  await dialog.getByRole("button", { name: "Đặt lại", exact: true }).click();
  for (let attempt = 0; attempt < 80 && (giState.scores['gi-limited'] !== 0 || giState.scores['eq:gi-weapon-limited'] !== 0); attempt++) await delay(100);
  if (giState.scores['eq:hidden-weapon'] !== 7 || giState.scores['gi-standard'] !== 4) throw new Error("group reset changed an unrelated counter");
  await page.getByRole("button", { name: "Đặt lại toàn bộ", exact: true }).click();
  dialog = page.getByRole("dialog");
  const phrase = dialog.getByRole("textbox");
  if (await phrase.count()) await phrase.fill("ĐẶT LẠI");
  await dialog.getByRole("button", { name: "Đặt lại", exact: true }).click();
  for (let attempt = 0; attempt < 80 && (giState.scores.win !== 0 || giState.scores['gi-standard'] !== 0 || giState.scores['eq:hidden-weapon'] !== 0); attempt++) await delay(100);
  if (giState.scores.win !== 0 || giState.scores['gi-standard'] !== 0 || giState.scores['eq:hidden-weapon'] !== 0) throw new Error("all reset did not include all counters");
  results.push({ test: "direct entry, individual/group/all resets and scoped undo", status: "pass" });
  for (const game of games) {
    await page.goto(`http://127.0.0.1:${webPort}/`);
    const homeButton = page.getByRole("button", { name: "Vào trang chủ", exact: true });
    if (await homeButton.count()) await homeButton.click();
    const switcher = page.getByRole("group", { name: "Chọn game" });
    await switcher.waitFor();
    const gameNames = { gi: "Genshin Impact", hsr: "Honkai: Star Rail", ww: "Wuthering Waves", zzz: "Zenless Zone Zero" };
    const gameButton = switcher.locator(`button[title="${gameNames[game]}"]`);
    await gameButton.click();
    await page.waitForFunction(() => [...document.images].some((image) => image.complete && image.naturalWidth > 0));
    const imgs = await page.locator("img").evaluateAll((els) => els.map((e) => ({ alt: e.alt, loaded: e.complete && e.naturalWidth > 0, src: e.currentSrc })));
    if (!imgs.some((i) => i.loaded)) throw new Error(`${game}: no loaded catalog images; ${JSON.stringify(imgs)}`);
    await auditContrast('.cc-main-total span, .cc-main-counter-card__label, .cc-character-card__pool-badge, .cc-equipment-slot__tag, .cc-equipment-slot__name', `${game} Dashboard`);
    const smallTargets = await page.locator('.cc-home-shell .cc-score-stepper button:not(:disabled)').evaluateAll((buttons) => buttons.filter((button) => { const rect = button.getBoundingClientRect(); return rect.width < 44 || rect.height < 44; }).length);
    if (smallTargets) throw new Error(`${game}: ${smallTargets} enabled Dashboard counter controls are smaller than 44x44`);
    const previousWin = getState("hxrmtgenter", game).scores.win;
    const winPlus = page.getByRole("button", { name: "Tăng Win" }).first();
    if (await winPlus.count()) await winPlus.click(); else await page.getByRole("button", { name: /Win.*tăng|Tăng.*Win/i }).first().click();
    for (let attempt = 0; attempt < 40 && getState("hxrmtgenter", game).scores.win !== previousWin + 1; attempt++) await delay(100);
    if (getState("hxrmtgenter", game).scores.win !== previousWin + 1) throw new Error(`${game}: counter update did not reach the fixture`);
    await page.goto(`http://127.0.0.1:${webPort}/obs/${game}?owner=hxrmtgenter&animate=0`);
    await page.locator(".obs-widget").waitFor();
    await page.waitForTimeout(500);
    const obs = await page.locator(".obs-widget").getAttribute("data-connection-state");
    await auditContrast('.stat__label, .stat__value, .obs-count-badge, .obs-decision-signal, .obs-next-outcome, .obs-link-state:not(.is-live)', `${game} OBS`);
    const obsImages = await page.locator(".obs-widget img").evaluateAll((els) => els.map((e) => e.complete && e.naturalWidth > 0));
    if (!obsImages.some(Boolean)) throw new Error(`${game}: OBS has no loaded images`);
    results.push({ test: `${game} Dashboard/catalog/images/counter/OBS`, status: "pass", images: imgs.filter((i) => i.loaded).length, obsImages: obsImages.filter(Boolean).length, obs });
  }
  const gameNames = { gi: "Genshin Impact", hsr: "Honkai: Star Rail", ww: "Wuthering Waves", zzz: "Zenless Zone Zero" };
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
      states.set(stateKey("hxrmtgenter", game), { ...originalState, selected: characters.map((item) => item.slug), revision: originalState.revision + count });
      await page.goto(`http://127.0.0.1:${webPort}/`);
      await page.getByRole("group", { name: "Chọn game" }).locator(`button[title="${gameNames[game]}"]`).click();
      await page.waitForFunction((expected) => document.querySelectorAll('.cc-home-character-card').length === expected, count);
      if (await page.locator('.cc-equipment-slot--empty').count() !== characters.filter((item) => item.poolType === "limited" && !item.equipment).length) throw new Error(`${game}/${distribution}/${count}: missing equipment state not rendered`);
      if (!(await page.locator('.cc-home-character-card img[data-asset-state="fallback"]').count())) throw new Error(`${game}/${count}: missing image fallback not rendered`);
      await page.waitForFunction(() => Boolean(document.querySelector('.cc-home-character-card img[data-asset-state="error"]')));
      await page.waitForFunction(() => Boolean(document.querySelector('.cc-home-character-card img[data-asset-state="loaded"]')));
      await page.setViewportSize({ width: 390, height: 844 });
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error(`${game}/${count}: mobile Dashboard overflows horizontally`);
      if (process.env.CC_QA_OUTPUT && game === "zzz" && count === 32) await page.screenshot({ path: `${process.env.CC_QA_OUTPUT}/dashboard-zzz-32-mobile.png` });
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto(`http://127.0.0.1:${webPort}/obs/${game}?owner=hxrmtgenter&animate=0`);
      await page.waitForFunction((expected) => Number(document.querySelector('.obs-widget')?.dataset.rosterCount) === expected, count);
      if (count >= 4 && !(await page.locator('.portrait-frame--equipment img[data-asset-state="fallback"]').count())) throw new Error(`${game}/${count}: linked equipment without an image is missing from OBS`);
      for (const viewport of [{ width: 1280, height: 720 }, { width: 640, height: 360 }, { width: 300, height: 600 }]) {
        await page.setViewportSize(viewport);
        if (process.env.CC_QA_OUTPUT && game === "zzz" && count === 32) await page.screenshot({ path: `${process.env.CC_QA_OUTPUT}/obs-zzz-32-${viewport.width}x${viewport.height}.png` });
        const clipped = await page.locator('.obs-widget').evaluate((widget) => {
          const bounds = widget.getBoundingClientRect();
          return [...widget.querySelectorAll('.avatar-row, .avatar-row .portrait-frame, .avatar-row .obs-count-badge')].filter((item) => { const rect = item.getBoundingClientRect(); return rect.left < Math.max(0, bounds.left) - 1 || rect.right > Math.min(innerWidth, bounds.right) + 1 || rect.top < Math.max(0, bounds.top) - 1 || rect.bottom > Math.min(innerHeight, bounds.bottom) + 1; }).length;
        });
        if (clipped) throw new Error(`${game}/${count} at ${viewport.width}x${viewport.height}: ${clipped} OBS roster entries are clipped`);
        const collisions = await page.locator('.obs-widget').evaluate((widget) => {
          const rows = [...widget.querySelectorAll('.avatar-row')].map((row) => [...row.querySelectorAll('.portrait-frame--character, .portrait-frame--equipment, .obs-count-badge')].map((node) => node.getBoundingClientRect()));
          const overlaps = [];
          for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
            if (rows[i].some((a) => rows[j].some((b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1))) overlaps.push([i, j]);
          }
          return overlaps;
        });
        if (collisions.length) {
          if (process.env.CC_QA_OUTPUT) await page.screenshot({ path: `${process.env.CC_QA_OUTPUT}/obs-overlap.png` });
          throw new Error(`${game}/${count} at ${viewport.width}x${viewport.height}: OBS entries overlap ${JSON.stringify(collisions)}`);
        }
        const tooSmall = await page.locator('.obs-widget').evaluate((widget) => [...widget.querySelectorAll('.stat__label, .stat__value, .obs-count-badge, .obs-decision-signal, .obs-next-outcome, .obs-link-state:not(.is-live)')].filter((node) => {
          const rect = node.getBoundingClientRect();
          if (!rect.width || !rect.height) return false;
          let scale = 1;
          for (let ancestor = node; ancestor; ancestor = ancestor.parentElement) {
            const zoom = Number.parseFloat(getComputedStyle(ancestor).zoom);
            if (Number.isFinite(zoom)) scale *= zoom;
          }
          return Number.parseFloat(getComputedStyle(node).fontSize) * scale < 11.9;
        }).length);
        if (tooSmall) throw new Error(`${game}/${count} at ${viewport.width}x${viewport.height}: ${tooSmall} essential OBS labels are smaller than 12px`);
        const overlappingStats = await page.locator('.obs-widget').evaluate((widget) => [...widget.querySelectorAll('.stat')].filter((stat) => {
          const label = stat.querySelector('.stat__label')?.getBoundingClientRect();
          const value = stat.querySelector('.stat__value')?.getBoundingClientRect();
          return label && value && Math.min(label.right, value.right) - Math.max(label.left, value.left) > 1 && Math.min(label.bottom, value.bottom) - Math.max(label.top, value.top) > 1;
        }).length);
        if (overlappingStats) throw new Error(`${game}/${count} at ${viewport.width}x${viewport.height}: ${overlappingStats} OBS stat labels overlap their values`);
        if (game === "zzz" && distribution === "mixed" && count === 32 && viewport.width === 300) {
          const displayedBeforeOutage = Number(await page.locator('.stat.win .stat__value').textContent());
          let offline = true;
          const intercept = async (route) => {
            if (offline && route.request().headers()["x-view"] === "obs") await route.abort("failed");
            else await route.continue();
          };
          await page.route("**/api/state", intercept);
          await page.locator('.obs-widget[data-connection-state="stale"]').waitFor({ timeout: 15_000 });
          if (Number(await page.locator('.stat.win .stat__value').textContent()) !== displayedBeforeOutage) throw new Error("OBS lost its last valid score during outage");
          const warning = page.locator('.obs-link-state.is-stale');
          if (!await warning.isVisible()) throw new Error("OBS stale warning is hidden in compact layout");
          const warningSize = await warning.evaluate((node) => Number.parseFloat(getComputedStyle(node).fontSize));
          if (warningSize < 12) throw new Error(`OBS stale warning is too small: ${warningSize}px`);
          const state = getState("hxrmtgenter", game);
          state.scores.win += 1; state.revision += 1;
          offline = false;
          await page.locator('.obs-widget[data-connection-state="live"]').waitFor({ timeout: 15_000 });
          await page.waitForFunction((expected) => Number(document.querySelector('.stat.win .stat__value')?.textContent?.trim()) === expected, state.scores.win);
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
  await page.goto(`http://127.0.0.1:${webPort}/admin.html?game=gi&view=catalog`);
  await page.locator('.admin-grid .admin-card').first().waitFor();
  const sidebar = page.locator('.admin-sidebar');
  for (const label of ["Import", "Roster", "Quản trị", "Cài đặt"]) if (!(await sidebar.getByRole("button", { name: label, exact: true }).count())) throw new Error(`Admin sidebar missing ${label}`);
  await page.waitForFunction(() => Boolean(document.querySelector('.admin-grid img[data-asset-state="fallback"]')) && Boolean(document.querySelector('.admin-grid img[data-asset-state="error"]')));
  await page.waitForFunction(() => Boolean(document.querySelector('.roster-panel img[data-asset-state="fallback"]')) && Boolean(document.querySelector('.roster-panel img[data-asset-state="error"]')));
  await auditContrast('.admin-sidebar .admin-nav-button, .admin-page-title p, .roster-panel__heading p, .roster-panel__name strong', 'Admin');
  const orderBeforeGrid = await page.evaluate(() => Boolean(document.querySelector('.catalog-order-controls')?.compareDocumentPosition(document.querySelector('.admin-grid')) & Node.DOCUMENT_POSITION_FOLLOWING));
  if (!orderBeforeGrid) throw new Error("Admin order controls are not before the catalog grid");
  await page.locator('.admin-grid .admin-card').first().click();
  await page.getByRole("heading", { name: /Chỉnh sửa nhân vật/ }).waitFor();
  if (!new URL(page.url()).searchParams.get("character")) throw new Error("Admin profile has no distinct route");
  await page.getByRole("button", { name: "← Danh sách nhân vật" }).click();
  await sidebar.getByRole("button", { name: "Import", exact: true }).click();
  await page.getByRole("heading", { name: /Import nhân vật/ }).waitFor();
  await page.getByRole("button", { name: "← Danh sách nhân vật" }).click();
  results.push({ test: "Admin sidebar, profile route, ordering and image states", status: "pass" });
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
  vite.kill();
}
