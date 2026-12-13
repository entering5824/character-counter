import { translate } from "../../shared/i18n/language.js";
import { request } from "../../shared/management/api.js";

export async function loadCatalog(token, game, signal) {
  const items = [];
  let cursor = "";
  const seen = new Set();
  do {
    if (cursor && seen.has(cursor)) throw new Error(translate("Máy chủ trả lại cursor lặp."));
    if (cursor) seen.add(cursor);
    const params = new URLSearchParams({ game, limit: "100", ...(cursor ? { cursor } : {}) });
    const result = await request(`/api/settings/characters?${params}`, { token, signal });
    items.push(...result.items);
    cursor = result.nextCursor || "";
  } while (cursor);
  return items;
}

export function saveCharacter(token, item, payload) {
  return request(item ? `/api/settings/characters/${encodeURIComponent(item.id)}` : "/api/settings/characters", { token, method: item ? "PATCH" : "POST", body: payload });
}
