import { expect, test } from "@playwright/test";

test("public reads retry a 503 once and render a missing profile without retries", async ({ page, baseURL }) => {
  let attempts = 0, missing = 0;
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL) return route.abort();
    if (url.pathname === "/api/public/stats") {
      if (++attempts === 1) return route.fulfill({ status: 503, json: {} });
      return route.fulfill({ json: { totalUniqueStreamers: 25, totalPullsTracked: { gi: 40 }, activeLast7Days: 6 } });
    }
    if (url.pathname === "/api/public/profiles/sample/gi") {
      return route.fulfill({ json: { main: { scores: { win: 8, lose: 2 } } } });
    }
    if (url.pathname === "/api/public/profiles/missing/gi") {
      missing++;
      return route.fulfill({ status: 404, json: {} });
    }
    if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {} });
    return route.continue();
  });
  await page.goto("/showcase?lang=vi");
  await expect(page.locator(".public-stat-featured strong")).toHaveText("40");
  expect(attempts).toBe(2);
  await page.goto("/u/sample/gi");
  await expect(page.locator(".public-profile-stats")).toContainText("80%");
  await page.goto("/u/missing/gi");
  await expect(page.getByText("Không tìm thấy hồ sơ cho tài khoản và game này.")).toBeVisible();
  await expect(page.locator(".public-profile-stats")).toHaveCount(0);
  expect(missing).toBe(1);
});
