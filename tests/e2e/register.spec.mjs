import { test, expect } from "@playwright/test";

for (const width of [390, 1366]) {
  test(`registration field feedback at ${width}px`, async ({ page, baseURL }) => {
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => {
      if (message.text() === "Service Worker registration blocked by Playwright") return;
      if (["warning", "error"].includes(message.type())) errors.push(message.text());
    });
    await page.setViewportSize({ width, height: 844 });
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      if (url.origin !== baseURL) return route.fulfill({ body: "" });
      if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {} });
      return route.continue();
    });
    await page.goto("/register");
    await expect(page).toHaveURL("/register");
    await expect(page).toHaveTitle(/Character Counter/);
    const username = page.locator("#register-username");
    const password = page.locator("#register-password");
    const confirmation = page.locator("#register-confirmation");
    await page.locator('.cc-auth-form button[type="submit"]').click();
    await expect(username).toBeFocused();
    await username.fill("ab");
    await expect(username).toHaveAttribute("aria-invalid", "true");
    await expect(username).toHaveAttribute("aria-describedby", /username-help/);
    await expect(username).toHaveAttribute("aria-describedby", /register-username-error/);
    await username.fill("demo");
    await password.fill("12345678");
    await confirmation.fill("1234567");
    await expect(page.locator("#register-confirmation-error")).toBeVisible();
    await page.locator(".cc-ui-password__toggle").last().click();
    await expect(password).toHaveAttribute("type", "password");
    await expect(confirmation).toHaveAttribute("type", "text");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(page.locator(".cc-auth-shell")).toHaveAttribute("data-paused", "true");
    await expect(page.locator("vite-error-overlay")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if (process.env.COMMUNITY_QA) await page.screenshot({ path: process.env.COMMUNITY_QA + "/register-" + width + ".png" });
    await confirmation.fill("12345678");
    await expect(page.locator(".cc-ui-error")).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}
