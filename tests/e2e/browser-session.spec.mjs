import { test, expect } from "@playwright/test";
import { resolve } from "node:path";
import { createApp } from "../../backend/src/app.mjs";
import { hashPasswordString } from "../../backend/src/modules/auth/passwords.mjs";

for (const remember of [false, true]) {
  test("integrated cookie session, remember=" + remember, async ({ page, context }) => {
    const user = { _id: "fixture", username: "alice", role: "user", active: true,
      password: await hashPasswordString("fixture-passphrase"), sessionVersion: 0 };
    const users = {
      findByUsername: async name => name === user.username ? { ...user }
        : name === "bob" ? { ...user, _id: "fixture-2", username: "bob", sessionVersion: 0 } : null,
      revokeSessions: async name => { if (name === user.username) user.sessionVersion++; },
    };
    const app = createApp({ users, staticRoot: resolve("dist"),
      sessionSecret: "session-fixture-for-local-browser-only",
      securityStore: { async charge() { return { allowed: true }; } } });
    const server = app.listen(0, "127.0.0.1");
    try {
      await new Promise(resolve => server.once("listening", resolve));
      const origin = "http://127.0.0.1:" + server.address().port;
      await context.route("**/*", route => {
        const url = new URL(route.request().url());
        if (url.origin !== origin) return route.abort();
        if (url.pathname.startsWith("/api/") && !url.pathname.startsWith("/api/auth/")) {
          return route.fulfill({ json: {} });
        }
        return route.continue();
      });
      await page.goto(origin + "/login");
      await page.locator("#login-username").fill("alice");
      await page.locator("#login-password").fill("fixture-passphrase");
      await page.locator("#login-remember").setChecked(remember);
      await page.locator(".cc-auth-form button[type=submit]").click();
      await page.waitForFunction(() => sessionStorage.authUser || localStorage.authUser);
      const selector = await page.evaluate(saved =>
        JSON.parse((saved ? localStorage : sessionStorage).authUser).token, remember);
      expect(selector).toMatch(/^cc_[a-f0-9]{32}$/);
      const [cookie] = await context.cookies(origin);
      expect(cookie.httpOnly).toBe(true);
      expect(cookie.sameSite).toBe("Strict");
      expect(cookie.expires > 0).toBe(remember);
      expect(await page.evaluate(() => document.cookie)).toBe("");
      expect(await page.evaluate(secret => JSON.stringify([localStorage, sessionStorage]).includes(secret), cookie.value)).toBe(false);
      const verified = page.waitForResponse(response => response.url() === origin + "/api/auth/session");
      await page.goto(origin + "/account");
      expect((await verified).status()).toBe(200);
      await expect(page.locator("h1")).toHaveText("Tài khoản");
      if (!remember) {
        const other = await context.newPage();
        await other.goto(origin + "/login");
        await other.locator("#login-username").fill("bob");
        await other.locator("#login-password").fill("fixture-passphrase");
        await other.locator(".cc-auth-form button[type=submit]").click();
        await other.waitForFunction(() => sessionStorage.authUser);
        const who = tab => tab.evaluate(async () => {
          const { token } = JSON.parse(sessionStorage.authUser);
          const response = await fetch("/api/auth/session", { headers: { Authorization: "Bearer " + token } });
          return (await response.json()).user.username;
        });
        expect(await who(page)).toBe("alice");
        expect(await who(other)).toBe("bob");
        expect((await context.request.get(origin + "/api/auth/session")).status()).toBe(401);
        const second = await other.evaluate(() => JSON.parse(sessionStorage.authUser).token);
        const ended = await context.request.post(origin + "/api/auth/logout", { headers: { Authorization: "Bearer " + second } });
        expect(ended.status()).toBe(204);
        expect(await who(page)).toBe("alice");
        await other.close();
      }
      const logout = await context.request.post(origin + "/api/auth/logout", { headers: { Authorization: "Bearer " + selector } });
      expect(logout.status()).toBe(204);
      expect(await context.cookies(origin)).toHaveLength(0);
    } finally {
      server.close();
    }
  });
}
