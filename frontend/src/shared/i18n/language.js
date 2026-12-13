import english from "./english.js";

const preference = "character-counter.language";

function currentLanguage() {
  if (typeof window === "undefined") return "vi";
  const url = new URL(window.location.href);
  if (url.searchParams.get("lang") === "en") return "en";
  if (url.searchParams.get("lang") === "vi") return "vi";
  try {
    return window.localStorage.getItem(preference) === "en" ? "en" : "vi";
  } catch {
    return "vi";
  }
}

export const language = currentLanguage();
export const locale = language === "en" ? "en-US" : "vi-VN";

// Reinitialize module-level labels and Intl formatters together. Browser
// navigation also respects the editors' existing beforeunload guards.
export function switchLanguage() {
  const next = language === "vi" ? "en" : "vi";
  const url = new URL(window.location.href);
  try {
    window.localStorage.setItem(preference, next);
    url.searchParams.delete("lang");
  } catch {
    url.searchParams.set("lang", next);
  }
  window.location.replace(url.href);
}

// Only translate authored UI strings. Insert names and other data verbatim.
export function translate(message, ...values) {
  const template = language === "en" ? english[message] ?? message : message;
  let index = 0;
  return values.length ? template.replace(/\{\}/g, () => values[index++]) : template;
}
