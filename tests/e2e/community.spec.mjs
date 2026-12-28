import { test, expect } from "@playwright/test";

for (const width of [390, 1366]) {
  test("community languages, policies, support and account controls at " + width, async ({ page, baseURL }) => {
    const errors = [];
    let requests = 0;
    const user = { id: "demo-id", username: "demo", role: "user" };
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", e => { if (e.type() === "error") errors.push(e.text()); });
    await page.setViewportSize({ width, height: 844 });
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      if (url.origin !== baseURL) return route.abort();
      if (url.pathname === "/api/auth/session") return route.fulfill({ json: { user } });
      if (url.pathname === "/api/account/export") return route.fulfill({ json: { account: user, scores: [] } });
      if (url.pathname === "/api/account" && route.request().method() === "DELETE") {
        requests++;
        return route.fulfill({ status: 204 });
      }
      if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {} });
      return route.continue();
    });
    const check = async name => {
      expect(await page.locator("vite-error-overlay").count()).toBe(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      if (process.env.COMMUNITY_QA) await page.screenshot({ path: process.env.COMMUNITY_QA + "/" + name + width + ".png", fullPage: true, animations: "disabled" });
    };
    await page.goto("/login");
    await expect(page.locator(".cc-language-switch option")).toHaveCount(7);
    for (const [code, heading] of Object.entries({ id: "Masuk", th: "เข้าสู่ระบบ", zh: "登录", ja: "ログイン", ko: "로그인", en: "Sign in", vi: "Đăng nhập" })) {
      await page.locator(".cc-language-switch select").selectOption(code);
      await expect(page.locator("html")).toHaveAttribute("lang", code);
      await expect(page.locator("h1")).toHaveText(heading);
      if (code === "ja") await check("japanese");
    }
    await page.locator(".auth-info > summary").click();
    await expect(page.locator(".project-support")).toBeHidden();
    await page.locator(".project-links summary").click();
    await expect(page.locator(".project-support code")).toHaveText("030421050897");
    await check("support");
    await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async text => { document.body.dataset.copied = text; } },
    }));
    await page.locator(".project-support button").click();
    await expect(page.locator("body")).toHaveAttribute("data-copied", "030421050897");
    await expect(page.locator(".project-support [role=status]")).toHaveText("Đã sao chép");
    for (const path of ["privacy", "terms", "takedown"]) {
      await page.locator('.project-links a[href="/' + path + '"]').click();
      await expect(page.locator(".project-mail")).toHaveText("phamtusocialnetwork5824@gmail.com");
      await check(path);
    }
    await page.evaluate(profile => localStorage.setItem("authUser", JSON.stringify({ ...profile, token: "test" })), user);
    await page.goto("/account");
    await expect(page.locator("h1")).toHaveText("Tài khoản");
    await check("account");
    const downloaded = page.waitForEvent("download");
    await page.getByRole("button", { name: "Tải dữ liệu JSON" }).click();
    expect((await downloaded).suggestedFilename()).toBe("character-counter.json");
    await page.getByRole("button", { name: "Xóa tài khoản" }).click();
    await page.getByRole("button", { name: "Xóa vĩnh viễn" }).click();
    expect(requests).toBe(0);
    const deletion = page.getByRole('form', { name: 'Xóa tài khoản' });
    await deletion.locator('[name="password"]').fill("test-only");
    await deletion.locator('[name="confirm"]').fill("DELETE");
    await deletion.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Xóa vĩnh viễn" }).click();
    await expect(page).toHaveURL(/\/login$/);
    expect(requests).toBe(1);
    expect(errors).toEqual([]);
  });
}
