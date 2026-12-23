import { test, expect } from "@playwright/test";

for (const remember of [false, true]) {
  test("login feedback and session persistence, remember=" + remember, async ({ page, context, baseURL }) => {
    const user = { username: "demo", role: "user", id: "fixture" };
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.setViewportSize({ width: remember ? 1366 : 390, height: 844 });
    let attempts = 0;
    let release = () => {};
    const pending = new Promise(resolve => { release = () => resolve(undefined); });
    await context.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.origin !== baseURL) return route.abort();
      if (url.pathname === "/api/auth/login") {
        if (++attempts === 1) {
          await pending;
          return route.fulfill({ status: 401, json: { error: "invalid credentials" } });
        }
        return route.fulfill({ json: { user, token: "fixture-token" } });
      }
      if (url.pathname === "/api/auth/session") return route.fulfill({ json: { user } });
      if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {} });
      return route.continue();
    });
    await page.goto("/login");
    const username = page.locator("#login-username");
    const password = page.locator("#login-password");
    const submit = page.locator('.cc-auth-form button[type="submit"]');
    const checkbox = page.locator("#login-remember");
    await expect(username).toHaveAttribute("autocomplete", "username");
    await expect(password).toHaveAttribute("autocomplete", "current-password");
    await expect(checkbox).not.toBeChecked();
    await submit.click();
    await expect(username).toHaveAttribute("aria-invalid", "true");
    await username.fill(user.username);
    await password.fill("wrong");
    await password.dispatchEvent("keydown", { key: "A", modifierCapsLock: true });
    await expect(page.locator("#login-caps")).toBeVisible();
    await password.blur();
    await expect(page.locator("#login-caps")).toHaveCount(0);
    await checkbox.setChecked(remember);
    await submit.click();
    await expect(submit).toBeDisabled();
    await expect(submit).toHaveAttribute("aria-busy", "true");
    if (process.env.COMMUNITY_QA) await page.screenshot({ path: process.env.COMMUNITY_QA + "/summon-" + remember + ".png" });
    release();
    await expect(page.locator("#login-error-message")).toHaveText("Sai tài khoản hoặc mật khẩu.");
    await expect(password).toHaveAttribute("aria-invalid", "true");
    if (process.env.COMMUNITY_QA) await page.screenshot({ path: process.env.COMMUNITY_QA + "/login-" + remember + ".png" });
    await password.fill("fixture-secret");
    await expect(page.locator("#login-error-message")).toHaveCount(0);
    // Capture the short confirmation before the SPA replaces the form.
    await submit.evaluate(button => {
      const observer = new MutationObserver(() => {
        if (button.getAttribute("data-success") === "true") {
          document.body.dataset.loginConfirmation = button.textContent;
          observer.disconnect();
        }
      });
      observer.observe(button, { attributes: true, attributeFilter: ["data-success"] });
    });
    await submit.click();
    await page.waitForURL(baseURL + "/");
    await expect(page.locator("body")).toHaveAttribute("data-login-confirmation", "Đăng nhập thành công");
    const storage = () => page.evaluate(() => [localStorage, sessionStorage].map(store => store.getItem("authUser")));
    await page.goto("/account");
    await expect(page.locator("h1")).toHaveText("Tài khoản");
    const values = await storage();
    expect(values[remember ? 1 : 0]).toBeNull();
    expect(JSON.parse(values[remember ? 0 : 1])).toEqual({ ...user, token: "fixture-token" });
    const other = await context.newPage();
    await other.goto("/account");
    await expect(other.locator("h1")).toHaveText(remember ? "Tài khoản" : "Đăng nhập");
    expect(attempts).toBe(2);
    expect(errors).toEqual([]);
  });
}

test("showcase controls, reduced motion and game rotation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const bundled = [];
  page.on("request", req => { if (req.url().includes("/obs-art/")) bundled.push(req.url()); });
  await page.route("**/api/**", route => route.fulfill({ json: {
    limited: [{ slug: "miyabi", image: "/fixture/portrait.webp",
      equipment: { slug: "hailstorm-shrine", image: "/fixture/weapon.webp" } }],
    standard: [{ slug: "von-lycaon", image: "/fixture/standard.webp" }],
  } }));
  await page.route("**/fixture/*", route => route.fulfill({
    contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>',
  }));
  await page.goto("/login");
  const demo = page.locator(".cc-showcase");
  await expect(page.locator(".cc-auth-shell")).toHaveAttribute("data-paused", "true");
  await expect(demo.locator(".compact-pair")).toHaveCount(2);
  await demo.getByRole("button", { name: "ZZZ" }).click();
  for (const asset of ["portrait", "weapon", "standard"]) {
    await expect(demo.locator('image[href="/fixture/' + asset + '.webp"]')).toHaveCount(1);
  }
  await demo.getByText("HSR", { exact: true }).click();
  await expect(demo).toHaveAttribute("data-game", "HSR");
  await demo.getByText("GI", { exact: true }).click();
  await expect(demo).toHaveAttribute("data-game", "GI");
  await page.clock.install();
  await demo.getByRole("button", { name: "Phát demo" }).click();
  await page.clock.runFor(2000);
  await expect(demo.locator('[data-stat="win"]')).toHaveText("13");
  await page.clock.runFor(10000);
  await expect(demo).toHaveAttribute("data-game", "HSR");
  await demo.getByRole("button", { name: "Tạm dừng demo" }).click();
  await page.clock.runFor(4000);
  await expect(demo.locator('[data-stat="win"]')).toHaveText("15");
  expect(bundled).toEqual([]);
});
