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
