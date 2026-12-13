import { translate } from "../i18n/language.js";
import { normalizeGameId } from "../lib/games/registry.js";
import { apiRequest, dedupeGetRequest } from "./client.js";
import { API_RETRYABLE_STATUS } from "@/shared/config/api.js";

const CATALOG_RETRY_DELAYS = [500, 1_500];
const CATALOG_RETRYABLE_STATUS = new Set([...API_RETRYABLE_STATUS, 500]);

export async function fetchCharacterCatalog(gameId, params = {}) {
  const query = new URLSearchParams({ game: normalizeGameId(gameId) });
  if (params.poolType) query.set("poolType", params.poolType);
  const path = `/api/characters?${query.toString()}`;
  const options = {
    gameId,
    anonymous: true,
    retryDelays: CATALOG_RETRY_DELAYS,
    retryableStatus: CATALOG_RETRYABLE_STATUS,
  };
  return dedupeGetRequest(path, options, () => apiRequest(path, options));
}

export function fetchEquipmentLinks(gameId, options = {}) {
  return apiRequest("/api/admin/equipment-links", { gameId, signal: options.signal });
}

export function patchEquipmentLinks(gameId, payload, options = {}) {
  return apiRequest("/api/admin/equipment-links", {
    gameId,
    signal: options.signal,
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

function settingsQuery(params) {
  const query = new URLSearchParams(params);
  return query.toString() ? `?${query}` : "";
}

export function fetchSettingsCharacters(params = {}) {
  return apiRequest(`/api/settings/characters${settingsQuery(params)}`);
}

export async function fetchAllSettingsCharacters(params = {}) {
  const items = [];
  let cursor = "";
  const seenCursors = new Set();
  let result = { items, total: 0, nextCursor: null, prevCursor: null };
  while (true) {
    if (cursor && seenCursors.has(cursor)) throw new Error(translate("Danh sách trả về cursor lặp; không thể tải hết dữ liệu."));
    if (cursor) seenCursors.add(cursor);
    result = await fetchSettingsCharacters({ ...params, cursor, direction: "next", limit: 100 });
    items.push(...(result.items || []));
    cursor = result.nextCursor || "";
    if (!cursor) break;
  }
  return { ...result, items, total: Number(result.total ?? items.length), nextCursor: null, prevCursor: null };
}

export function checkSettingsCharacterAvailability(params, options = {}) {
  return apiRequest(`/api/settings/characters/check${settingsQuery(params)}`, { signal: options.signal });
}

export function createSettingsCharacter(payload) {
  return apiRequest("/api/settings/characters", { method: "POST", body: JSON.stringify(payload) });
}

export function updateSettingsCharacter(id, payload) {
  return apiRequest(`/api/settings/characters/${id}`, { method: "PATCH", body: JSON.stringify(payload) });
}

export function deleteSettingsCharacter(id) {
  return apiRequest(`/api/settings/characters/${id}`, { method: "DELETE" });
}

export function updateSettingsCharacterStatus(id, payload) {
  return apiRequest(`/api/settings/characters/${id}/status`, { method: "PATCH", body: JSON.stringify(payload) });
}

export function reorderSettingsCharacters(payload) {
  return apiRequest("/api/settings/characters/reorder", { method: "PATCH", body: JSON.stringify(payload) });
}

export function previewCharacterBulk(payload) {
  return apiRequest("/api/settings/characters/bulk/preview", { method: "POST", body: JSON.stringify(payload) });
}

export function applyCharacterBulk(payload) {
  return apiRequest("/api/settings/characters/bulk/apply", { method: "POST", body: JSON.stringify(payload) });
}

export function previewCharacterImport(payload) {
  return apiRequest("/api/settings/characters/import/preview", { method: "POST", body: JSON.stringify(payload) });
}

export function applyCharacterImport(payload) {
  return apiRequest("/api/settings/characters/import/apply", { method: "POST", body: JSON.stringify(payload) });
}
