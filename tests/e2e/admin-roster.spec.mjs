import { test, expect } from "@playwright/test";
import assert from "node:assert/strict";

test("roster draft survives cancelled game changes and browser Back", async ({ page, baseURL }) => {
  const user = { username: "fixture", role: "admin", privateCapabilities: { catalog: true } };
  let saved;
  await page.addInitScript((account) => localStorage.setItem("authUser", JSON.stringify({ ...account, token: "fixture" })), user);
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL) return route.abort();
    if (url.pathname === "/api/auth/session") return route.fulfill({ json: { user } });
    if (url.pathname === "/api/admin/roster") return route.fulfill({ json: {
      selected: ["one", "hidden"], revision: 1, characters: [
        { slug: "one", name: "One", pool: "limited", rarity: 5, active: true },
        { slug: "two", name: "Two", pool: "standard", rarity: 5, active: true },
        { slug: "hidden", name: "Hidden", pool: "standard", rarity: 4, active: true },
      ],
    } });
    if (url.pathname === "/api/admin/roster-assets/selection/gi" && route.request().method() === "PATCH") {
      saved = route.request().postDataJSON();
      return route.fulfill({ json: { selected: saved.selected, revision: 2 } });
    }
    if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {} });
    return route.continue();
  });

  await page.goto("/admin/zzz/roster");
  await page.getByRole("button", { name: "Thêm vào đội hình" }).click();
  await page.getByRole("searchbox", { name: "Tìm nhân vật" }).fill("Two");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("combobox", { name: "Chọn game" }).selectOption("gi");
  await expect(page).toHaveURL(/\/admin\/zzz\/roster$/);
  await expect(page.getByRole("button", { name: "Lưu thay đổi" })).toBeEnabled();

  const loaded = page.waitForResponse((response) => response.url().includes("/api/admin/roster?game=gi"));
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("combobox", { name: "Chọn game" }).selectOption("gi");
  await loaded;
  await expect(page.locator('.roster-page__games button[aria-pressed="true"]')).toHaveText("GI");
  await expect(page.getByRole("searchbox", { name: "Tìm nhân vật" })).toHaveValue("Two");
  await page.getByRole("searchbox", { name: "Tìm nhân vật" }).clear();
  await page.getByRole("button", { name: "Thêm vào đội hình" }).click();
  await expect(page.getByRole("button", { name: "Lưu thay đổi" })).toBeEnabled();
  const dialog = page.waitForEvent("dialog");
  await page.evaluate(() => history.back());
  await (await dialog).dismiss();
  await expect(page).toHaveURL(/\/admin\/gi\/roster$/);
  await expect(page.getByRole("button", { name: "Lưu thay đổi" })).toBeEnabled();
  await page.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(page.getByRole("button", { name: "Lưu thay đổi" })).toBeDisabled();
  assert.deepEqual(saved, { selected: ["one", "hidden", "two"], expectedRevision: 1 });

  const zzzLoaded = page.waitForResponse((response) => response.url().includes("/api/admin/roster?game=zzz"));
  await page.getByRole("combobox", { name: "Chọn game" }).selectOption("zzz");
  await zzzLoaded;
  await expect(page.locator('.roster-page__games button[aria-pressed="true"]')).toHaveText("ZZZ");
  await page.getByRole("button", { name: "Thêm vào đội hình" }).click();
  await expect(page.getByRole("button", { name: "Lưu thay đổi" })).toBeEnabled();
  const confirmBack = page.waitForEvent("dialog");
  await page.evaluate(() => history.back());
  await (await confirmBack).accept();
  await expect(page).toHaveURL(/\/admin\/gi\/roster$/);
  await expect(page.locator('.roster-page__games button[aria-pressed="true"]')).toHaveText("GI");
  await page.getByRole("button", { name: "Thêm vào đội hình" }).click();
  await expect(page.getByRole("button", { name: "Lưu thay đổi" })).toBeEnabled();
  let confirmations = 0;
  page.on("dialog", (prompt) => { confirmations++; return prompt.accept(); });
  await page.getByRole("button", { name: "Về Dashboard" }).click();
  await expect(page).toHaveURL(baseURL + "/");
  expect(confirmations).toBe(1);
});
