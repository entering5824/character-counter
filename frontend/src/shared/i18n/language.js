export const languages = {
  vi: { name: "Tiếng Việt", locale: "vi-VN", load: null },
  en: { name: "English", locale: "en-US", load: null },
  id: { name: "Bahasa Indonesia", locale: "id-ID", load: () => import("./resources/id.js") },
  th: { name: "ไทย", locale: "th-TH", load: () => import("./resources/th.js") },
  zh: { name: "简体中文", locale: "zh-CN", load: () => import("./resources/zh.js") },
  ja: { name: "日本語", locale: "ja-JP", load: () => import("./resources/ja.js") },
  ko: { name: "한국어", locale: "ko-KR", load: () => import("./resources/ko.js") },
};
const preference = "character-counter.language";
function currentLanguage() {
  if (typeof window === "undefined") return "vi";
  const query = new URL(window.location.href).searchParams.get("lang");
  if (query && Object.hasOwn(languages, query)) return query;
  try {
    const stored = window.localStorage.getItem(preference);
    return stored && Object.hasOwn(languages, stored) ? stored : "vi";
  } catch { return "vi"; }
}
export const language = currentLanguage();
export const locale = languages[language].locale;

const loadMessages = languages[language].load;
// Vietnamese uses the source strings. Other locales share English as a fallback.
const [en, localized] = await Promise.all([
  language === "vi" ? {} : import("./resources/en.js").then(m => m.default).catch(() => ({})),
  loadMessages?.().then(m => m.default).catch(() => null),
]);
const messages = localized ?? en;

export function switchLanguage(next) {
  if (!Object.hasOwn(languages, next) || language === next) return;
  const url = new URL(window.location.href);
  try {
    window.localStorage.setItem(preference, next);
    if (next === "vi") url.searchParams.delete("lang");
    else url.searchParams.set("lang", next);
  } catch {
    url.searchParams.set("lang", next);
  }
  window.location.replace(url.href);
}

export function translate(message, ...values) {
  const template = language === "vi" ? message : Object.hasOwn(messages, message)
    ? messages[message] : Object.hasOwn(en, message) ? en[message] : message;
  let index = 0;
  return values.length ? template.replace(/\{\}/g, () => values[index++]) : template;
}
