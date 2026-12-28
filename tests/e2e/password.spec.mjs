import { test, expect } from "@playwright/test";

test("recovery validates the trimmed code and translates rejected requests", async ({ page, baseURL }) => {
  let attempts = 0;
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL) return route.abort();
    if (url.pathname === "/api/auth/password/recover") {
      attempts++;
      return route.fulfill({ status: attempts === 1 ? 403 : 429, json: {} });
    }
    if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {} });
    return route.continue();
  });
  await page.goto("/login?lang=en");
  await page.getByRole("button", { name: "Forgot password?" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Username").fill("sample");
  await dialog.getByLabel("Recovery code", { exact: true }).fill(" sample-code ");
  const submit = dialog.getByRole("button", { name: "Reset password" });
  for (const value of ["sample-code", "new-example"]) {
    await dialog.getByLabel("New password (at least 8 characters)").fill(value);
    await dialog.getByLabel("Re-enter new password").fill(value);
    await submit.click();
    await expect(dialog.getByRole("alert")).toHaveText(value === "sample-code"
      ? "Choose a new password different from the value above."
      : "Incorrect username or recovery code.");
  }
  await submit.click();
  await expect(dialog.getByRole("alert")).toHaveText("Too many attempts. Try again in 15 minutes.");
  expect(attempts).toBe(2);
});

test("password change, recovery code and anonymous recovery", async ({ page, baseURL }) => {
  const user = { id: "fixture", username: "qa-user", role: "user" };
  const calls = [];
  await page.route("**/*", route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== baseURL) return route.abort();
    if (url.pathname.startsWith("/api/auth/password/")) {
      const action = url.pathname.split("/").pop();
      calls.push({ action, payload: req.postDataJSON(), auth: req.headers().authorization });
      return route.fulfill({ json: action === "code" ? { code: "sample-recovery" } : {} });
    }
    if (url.pathname === "/api/auth/session") return route.fulfill({ json: { user } });
    if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {} });
    return route.continue();
  });
  await page.goto("/login");
  await page.evaluate(profile => localStorage.setItem("authUser", JSON.stringify({ ...profile, token: "fixture" })), user);
  await page.goto("/account");
  const fillPair = async (form, value) => {
    await form.locator('[name="newPassword"]').fill(value);
    await form.locator('[name="confirm"]').fill(value);
  };
  const form = page.locator('form:has([name="newPassword"])');
  await form.locator('[name="password"]').fill("sample-current");
  await fillPair(form, "sample-new");
  await form.locator('[name="confirm"]').fill("sample-mismatch");
  await form.locator('[type="submit"]').click();
  await expect(form.getByRole("alert")).toBeVisible();
  expect(calls).toHaveLength(0);
  await fillPair(form, "sample-new");
  await form.locator('[type="submit"]').click();
  await expect(page).toHaveURL(baseURL + "/login");
  expect(await page.evaluate(() => localStorage.getItem("authUser"))).toBeNull();
  expect(calls[0]).toMatchObject({ action: "change", auth: "Bearer fixture", payload: { newPassword: "sample-new" } });
  await page.evaluate(profile => localStorage.setItem("authUser", JSON.stringify({ ...profile, token: "fixture" })), user);
  await page.goto("/account");
  await page.getByRole("button", { name: "Tạo mã khôi phục" }).click();
  await page.locator('input[name="password"]').fill("sample-new");
  await page.getByRole("button", { name: "Tạo mã mới" }).click();
  await expect(page.getByText("sample-recovery")).toBeVisible();
  await page.getByRole("button", { name: "Đã lưu mã" }).click();
  await expect(page.getByText("sample-recovery")).toHaveCount(0);
  expect(calls[1]).toMatchObject({ action: "code", auth: "Bearer fixture" });
  await page.evaluate(() => localStorage.removeItem("authUser"));
  await page.goto("/login");
  await page.locator("#login-username").fill(user.username);
  await page.getByRole("button", { name: "Quên mật khẩu?" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator('[name="username"]')).toHaveValue(user.username);
  await dialog.locator('[name="password"]').fill("sample-recovery");
  await fillPair(dialog, "new-after-recovery");
  await dialog.locator('[type="submit"]').click();
  await expect(dialog).toHaveCount(0);
  expect(calls[2]).toEqual({ action: "recover", auth: undefined, payload: {
    username: user.username, password: "sample-recovery", newPassword: "new-after-recovery",
  } });
  expect(calls).toHaveLength(3);
});
