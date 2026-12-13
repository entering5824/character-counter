import { apiRequest, clearRejectedAuth, dedupeGetRequest } from "./client.js";

export async function fetchState(gameId, view, scope, fetchOptions = {}) {
  const options = {
    gameId,
    scope,
    anonymous: view === "obs" && Boolean(scope?.owner),
    headers: view === "obs" ? { "x-view": "obs" } : undefined,
    signal: fetchOptions.signal,
  };
  const state = await dedupeGetRequest("/api/state", options, () => apiRequest("/api/state", options));
  if (view !== "obs" && state?.authenticated === false && fetchOptions.token) clearRejectedAuth(`Bearer ${fetchOptions.token}`);
  if (fetchOptions.owner && state?.owner && state.owner.toLowerCase() !== fetchOptions.owner.toLowerCase()) {
    throw new Error("Dashboard account changed");
  }
  return state;
}


export function patchMain(payload, gameId) {
  return apiRequest("/api/main", { gameId, method: "PATCH", body: JSON.stringify(payload) });
}

export function mutateCounter(gameId, mutation) {
  return apiRequest("/api/counters/mutate", { gameId, method: "POST", body: JSON.stringify(mutation) });
}

export function resetCounter(gameId, reset) {
  return apiRequest("/api/counters/reset", { gameId, method: "POST", body: JSON.stringify(reset) });
}
