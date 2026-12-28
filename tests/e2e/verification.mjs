import assert from "node:assert/strict";
import { resolve } from "node:path";
import { build } from "vite";
import { createApp } from "../../backend/src/app.mjs";
import { launchBrowser } from "../support/browser.mjs";

process.env.VITE_TURNSTILE_SITE_KEY = "fixture";
const staticRoot = resolve("node_modules/.cache/verification-build");
await build({ configFile: "frontend/vite.config.js", logLevel: "error", build: { outDir: staticRoot } });
const app = createApp({ users: {}, staticRoot, sessionSecret: "fixture-for-security-verification-only" });
const server = app.listen(0, "127.0.0.1");
let browser;
try {
  await new Promise(resolve => server.once("listening", resolve));
  const origin = "http://127.0.0.1:" + server.address().port;
  browser = await launchBrowser();
  for (const action of ["login", "register"]) {
    const page = await browser.newPage({ serviceWorkers: "block", viewport: { width: 390, height: 844 } });
    page.setDefaultTimeout(8000);
    let scripts = 0;
    const attempts = [];
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", route => {
      const req = route.request();
      const url = new URL(req.url());
      if (url.hostname === "challenges.cloudflare.com") {
        if (++scripts === 1) return route.abort();
        return route.fulfill({ contentType: "application/javascript", body: `
          let count = 0;
          window.turnstile = {
            render(container, options) {
              if (options.action !== "${action}") throw Error("unexpected action");
              window.expireTestWidget = options["expired-callback"];
              options.callback("sample-" + ++count);
              return String(count);
            }, remove() {}, reset() {}
          };
        ` });
      }
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/api/auth/" + action) {
        attempts.push(req.postDataJSON());
        if (action === "register") return route.fulfill({ json: {} });
        return route.fulfill({ status: 403, json: { code: "TURNSTILE_REQUIRED", error: "verification" } });
      }
      const user = { username: "demo", role: "user", id: "demo-id" };
      if (url.pathname === "/api/auth/login") return route.fulfill({ json: { user, token: "test-only" } });
      if (url.pathname === "/api/auth/session") return route.fulfill({ json: { user } });
      if (url.pathname === "/api/characters") return route.fulfill({ json: {
        limited: [{ slug: "sample", name: "Sample", rarity: 5, pool: "limited" }], standard: [],
      } });
      if (url.pathname === "/api/state") return route.fulfill({ json: {
        authenticated: true, main: { selected: ["sample"], revision: 1, scores: {} },
      } });
      if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {} });
      return route.continue();
    });
    await page.goto(origin + "/" + action + "?lang=en");
    await page.locator("#" + action + "-username").fill("demo");
    await page.locator("#" + action + "-password").fill("sample-password");
    const submit = page.locator(".cc-auth-form button[type=submit]");
    if (action === "register") await page.locator("#register-confirmation").fill("sample-password");
    else await submit.click();
    const retry = page.getByRole("button", { name: "Try again" });
    await retry.waitFor();
    if (action === "login") assert.ok(await submit.isDisabled());
    await retry.click();
    await page.waitForFunction(() => typeof Reflect.get(window, "expireTestWidget") === "function");
    await page.evaluate(() => Reflect.get(window, "expireTestWidget")());
    await retry.waitFor();
    if (action === "login") assert.ok(await submit.isDisabled());
    await retry.click();
    assert.equal(await page.locator("#" + action + "-username").inputValue(), "demo");
    const posted = page.waitForRequest(req => req.url() === origin + "/api/auth/" + action);
    await submit.click();
    assert.equal((await posted).postDataJSON().turnstileToken, "sample-2");
    if (action === "register") {
      await page.waitForURL("**/login?created=1");
      assert.equal(await page.locator("#login-username").inputValue(), "demo");
      await page.locator("#login-password").fill("sample-password");
      await submit.click();
      const welcome = page.locator(".cc-first-counter");
      await welcome.waitFor();
      assert.match(await welcome.innerText(), /Start with Zenless Zone Zero/);
      await welcome.getByRole("button", { name: "Set up OBS" }).click();
      await page.getByRole("dialog").waitFor();
      await page.keyboard.press("Escape");
      await page.getByRole("dialog").waitFor({ state: "hidden" });
      await welcome.getByRole("button", { name: "Track manually" }).click();
      await welcome.waitFor({ state: "detached" });
      assert.equal(await page.evaluate(() => document.activeElement.id), "main-counter");
      await page.reload();
      await page.locator("#main-counter").waitFor();
      assert.equal(await welcome.count(), 0);
      await page.evaluate(() => localStorage.setItem("cc:preferences:demo:zzz", JSON.stringify({
        preferences: { keyboardShortcuts: { win: "a", lose: "b", undo: "c", redo: "d" } },
      })));
      await page.reload();
      const toggle = page.locator(".cc-shortcut-option input");
      const keys = page.locator(".cc-shortcut-guide kbd");
      await keys.first().waitFor();
      assert.deepEqual(await keys.allTextContents(), ["A", "B", "C", "D"]);
      await toggle.uncheck();
      await page.reload();
      await page.locator('.cc-home-dashboard-grid[aria-busy="false"]').waitFor();
      assert.equal(await toggle.isChecked(), false);
      assert.equal(await keys.count(), 0);
      const win = page.locator(".cc-main-counter-card--win");
      const before = await win.innerText();
      await page.locator("#main-counter").focus();
      await page.keyboard.press("a");
      assert.equal(await win.innerText(), before);
      await toggle.check();
      await page.locator("#main-counter").focus();
      await page.keyboard.press("a");
      await win.getByText("1", { exact: true }).first().waitFor({ timeout: 5000 });
    }
    assert.equal(scripts, 2);
    assert.equal(attempts.length, action === "login" ? 2 : 1);
    assert.deepEqual(errors, []);
    await page.close();
    console.log(action, "passed script retry, expiry and renewed submission under CSP");
  }
} finally {
  await browser?.close();
  server.close();
}
