import assert from "node:assert/strict";
import process from "node:process";
import { build, launchBrowser } from "../support/browser.mjs";
import { preview } from "vite";
import english from "../../frontend/src/shared/i18n/resources/en.js";

for (const [source, target] of Object.entries(english)) {
  assert.equal(source.split("{}").length, target.split("{}").length, source);
}

const server = await preview({ build, configFile: "frontend/vite.config.js", preview: { host: "127.0.0.1", port: 0 } });
const origin = new URL(server.resolvedUrls.local[0]).origin;
let browser;
try {
  browser = await launchBrowser();
  for (const width of [1366, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 844 }, serviceWorkers: "block" });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", msg => { if (["warning", "error"].includes(msg.type()) && msg.text() !== "Service Worker registration blocked by Playwright") errors.push(msg.text()); });
    const user = { username: "demo", role: "admin", privateCapabilities: { catalog: true, control: true } };
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      if (url.origin === "https://challenges.cloudflare.com" && url.pathname === "/turnstile/v0/api.js") {
        return route.fulfill({ contentType: "application/javascript", body: "window.turnstile = { render: () => 'fixture', remove: () => {} };" });
      }
      if (url.origin !== origin) return route.abort();
      if (!url.pathname.startsWith("/api/")) return route.continue();
      const fixtures = {
        "/api/auth/session": { user },
        "/api/public/stats": { totalPullsTracked: { gi: 1234 }, totalUniqueStreamers: 5, activeLast7Days: 2 },
        "/api/characters": { limited: [], standard: [] },
        "/api/admin/roster": { characters: [], selected: [], revision: 1 },
        "/api/state": { authenticated: true, main: { selected: [], scores: { win: 2, lose: 1 }, revision: 1 } },
      };
      return route.fulfill({ json: fixtures[url.pathname] || { items: [], users: [] } });
    });
    async function check(path, expected, lang = "en") {
      await page.getByText(expected, { exact: true }).first().waitFor();
      assert.equal(new URL(page.url()).pathname, path);
      assert.match(await page.title(), /Character Counter/i);
      assert.equal(await page.locator("html").getAttribute("lang"), lang);
      assert.equal(await page.locator("vite-error-overlay").count(), 0);
      assert.ok(await page.locator(".cc-language-switch").isVisible());
      console.log(width, path, (await page.locator("body").innerText()).slice(0, 160));
      if (process.env.QA_DIR) await page.screenshot({ animations: "disabled", path: process.env.QA_DIR + "/" + width + (path.slice(1).replaceAll("/", "-") || "home") + lang + ".png" });
    }
    await page.goto(origin + "/login");
    await check("/login", "Đăng nhập", "vi");
    await page.getByRole("combobox", { name: /Language|Chọn ngôn ngữ/ }).selectOption("en");
    await check("/login", "Sign in");
    await page.reload();
    await check("/login", "Sign in");
    await page.getByRole("link", { name: "Create account" }).click();
    await check("/register", "Create account");
    await page.goto(origin + "/showcase");
    await check("/showcase", "1,234");
    await page.evaluate(account => {
      localStorage.setItem("authUser", JSON.stringify({ ...account, token: "fixture" }));
      localStorage.setItem("obs-onboarding:v2-single-pool:demo", "complete");
    }, user);
    await page.goto(origin + "/");
    await check("/", "Wins");
    await page.goto(origin + "/admin/zzz/roster");
    await check("/admin/zzz/roster", "Dashboard and OBS roster");
    await page.getByRole("button", { name: "Clean up inactive accounts (90 days)", exact: true }).waitFor();
    await page.getByRole("button", { name: "← Dashboard", exact: true }).waitFor();
    await page.getByRole("combobox", { name: /Language|Chọn ngôn ngữ/ }).selectOption("vi");
    await check("/admin/zzz/roster", "Đội hình bảng đếm và OBS", "vi");
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser?.close();
  await server.close();
}


