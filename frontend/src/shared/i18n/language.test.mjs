import test from "node:test";
import assert from "node:assert/strict";
import { languages } from "./language.js";

test("community resources keep matching keys and placeholder counts", async () => {
  const reference = (await languages.id.load()).default;
  for (const code of ["id", "th", "zh", "ja", "ko"]) {
    const messages = (await languages[code].load()).default;
    assert.deepEqual(Object.keys(messages).sort(), Object.keys(reference).sort());
    for (const [key, value] of Object.entries(messages)) {
      assert.ok(value.trim(), key);
      assert.equal(value.split("{}").length, key.split("{}").length, key);
    }
  }
});

test("language query selects the locale and treats interpolated names as data", async () => {
  const original = globalThis.window;
  try {
    for (const [code, expected] of Object.entries({ id: "Masuk", th: "เข้าสู่ระบบ", zh: "登录", ja: "ログイン", ko: "로그인" })) {
      Object.defineProperty(globalThis, "window", { configurable: true, value: { location: { href: "https://example.test/?lang=" + code } } });
      const api = await import("./language.js?test=" + code);
      assert.equal(api.translate("Đăng nhập"), expected);
      assert.ok(api.translate("Tăng {}", "Test $&").includes("Test $&"));
    }
  } finally {
    if (original === undefined) Reflect.deleteProperty(globalThis, "window");
    else Object.defineProperty(globalThis, "window", { configurable: true, value: original });
  }
});
