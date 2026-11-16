import { apiRequest, clearRejectedAuth, dedupeGetRequest } from "./client.js";

export async function fetchState(gameId, view, scope, fetchOptions = {}) {
  const options = {
    gameId,
    scope,
    headers: view === "obs" ? { "x-view": "obs" } : undefined,
    signal: fetchOptions.signal,
  };
  const state = await dedupeGetRequest("/api/state", options, () => apiRequest("/api/state", options));
  if (state?.authenticated === false) clearRejectedAuth();
  return state;
}

export function patchMain(payload, gameId) {
  return apiRequest("/api/main", { gameId, method: "PATCH", body: JSON.stringify(payload) });
}

export function mutateCounter(gameId, mutation) {
  return apiRequest("/api/counters/mutate", { gameId, method: "POST", body: JSON.stringify(mutation) });
}
