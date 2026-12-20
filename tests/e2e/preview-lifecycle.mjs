import assert from "node:assert/strict";
import { createServer } from "vite";
import { launchBrowser } from "../support/browser.mjs";

const server = await (await createServer({ configFile: "frontend/preview/vite.config.mjs", server: { host: "127.0.0.1", port: 0, hmr: false } })).listen();
const origin = new URL(server.resolvedUrls.local[0]).origin;
const browser = await launchBrowser();
try {
  const page = await browser.newPage();
  let sessionFailures = 2; // StrictMode runs the initial effect twice in development.
  await page.addInitScript(() => {
    localStorage.setItem("rebuild:auth-token", "fixture");
    localStorage.setItem("rebuild:mutation:fixture:hsr", JSON.stringify({ owner: "fixture", key: "win", delta: 1, clientMutationId: "pending-1" }));
  });
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === "/api/auth/session") {
      if (sessionFailures > 0) { sessionFailures--; return route.fulfill({ status: 503, json: { error: "offline" } }); }
      return route.fulfill({ json: { user: { username: "fixture" } } });
    }
    if (url.pathname === "/api/state") {
      const game = route.request().headers()["x-game"];
      return route.fulfill({ json: { main: { revision: 1, scores: { win: game === "gi" ? 3 : 7 }, selected: [] } } });
    }
    if (url.pathname === "/api/characters") return route.fulfill({ json: { limited: [], standard: [] } });
    return route.continue();
  });
  await page.goto(origin);
  await page.getByText("Không thể kết nối để kiểm tra phiên.").waitFor();
  await page.getByRole("button", { name: "Thử lại" }).click();
  await page.getByLabel("Số Win").filter({ hasText: "3" }).waitFor();
  await page.getByRole("button", { name: "HSR", exact: true }).click();
  await page.getByLabel("Số Win").filter({ hasText: "7" }).waitFor();
  await page.getByText("Có thay đổi chưa được xác nhận. Gửi lại để đồng bộ an toàn.").waitFor();
  assert.equal(await page.getByRole("button", { name: "Tăng Win" }).isDisabled(), true);
  await page.getByRole("button", { name: "GI", exact: true }).click();
  await page.getByLabel("Số Win").filter({ hasText: "3" }).waitFor();
  assert.equal(await page.getByText("Có thay đổi chưa được xác nhận. Gửi lại để đồng bộ an toàn.").count(), 0);
  assert.equal(await page.getByRole("button", { name: "Tăng Win" }).isEnabled(), true);
  console.log("Preview session retry and game-scoped pending state OK");
} finally {
  await browser.close();
  await server.close();
}
