import { normalizeGameId } from "../lib/games/registry.js";
import { apiRequest } from "./client.js";

export function fetchPublicProfile(owner, gameId) {
  return apiRequest(`/api/public/profiles/${encodeURIComponent(owner)}/${normalizeGameId(gameId)}`);
}

export function fetchPublicStats() {
  return apiRequest("/api/public/stats");
}
