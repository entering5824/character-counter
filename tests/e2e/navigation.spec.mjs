import { test, expect } from "@playwright/test";

for (const width of [390, 1366]) {
  test("protected navigation, language persistence and reload at " + width, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: 844 });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      if (url.origin !== baseURL) return route.abort();
      if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {} });
      return route.continue();
    });
    await page.goto("/account");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByLabel("Tên đăng nhập")).toBeVisible();
    await page.getByRole("combobox", { name: /Language|Chọn ngôn ngữ/ }).selectOption("en");
    await page.getByRole("link", { name: "Create account" }).click();
    await page.reload();
    await expect(page).toHaveURL(/\/register/);
    await expect(page.getByText("Create account", { exact: true }).first()).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("vite-error-overlay")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    expect(errors).toEqual([]);
  });
}
