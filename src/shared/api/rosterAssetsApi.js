import { apiRequest } from "./client.js";

function gameQuery(gameId) {
  return `?game=${encodeURIComponent(gameId)}`;
}

export function fetchRosterAssets(gameId, options = {}) {
  return apiRequest(`/api/admin/roster-assets${gameQuery(gameId)}`, { gameId, signal: options.signal });
}

export function triggerRosterAssetSync(gameId) {
  return apiRequest(`/api/admin/roster-assets/sync${gameQuery(gameId)}`, { gameId, method: "POST" });
}

export function uploadRosterAsset(gameId, payload) {
  return apiRequest(`/api/admin/roster-assets/upload${gameQuery(gameId)}`, { gameId, method: "POST", body: JSON.stringify(payload) });
}
export function deleteRosterAsset(gameId, storagePath) {
  return apiRequest(`/api/admin/roster-assets/delete${gameQuery(gameId)}`, { gameId, method: "POST", body: JSON.stringify({ storagePath }) });
}
export function replaceRosterAsset(gameId, payload) {
  return apiRequest(`/api/admin/roster-assets/replace${gameQuery(gameId)}`, { gameId, method: "POST", body: JSON.stringify(payload) });
}

export function assignRosterAssets(id, gameId, payload) {
  return apiRequest(`/api/admin/roster-assets/${encodeURIComponent(id)}`, { gameId, method: "PATCH", body: JSON.stringify(payload) });
}

export function updateRosterSelection(gameId, selected) {
  return apiRequest(`/api/admin/roster-assets/selection/${encodeURIComponent(gameId)}`, { gameId, method: "PATCH", body: JSON.stringify({ game: gameId, selected }) });
}
