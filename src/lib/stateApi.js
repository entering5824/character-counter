import { normalizeGameId } from "./games/registry.js";

const API_BASE = import.meta.env.VITE_API_BASE || "";
const AUTH_STORAGE_KEY = "authUser";
const REQUEST_TIMEOUT_MS = 30000;
const RETRYABLE_STATUS = new Set([502, 503, 504]);

function getScopeHeaders(gameId, explicitScope) {
  const headers = gameId ? { "x-game": normalizeGameId(gameId) } : {};
  if (explicitScope?.owner) {
    headers["x-owner"] = String(explicitScope.owner).trim();
    headers["x-pool-id"] = String(explicitScope.poolId || "default").trim() || "default";
    return headers;
  }
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    const user = raw ? JSON.parse(raw) : null;
    if (user?.username) {
      headers["x-owner"] = user.username;
      const poolKey = `activePoolId:${user.username}`;
      const poolId = String(localStorage.getItem(poolKey) || "default").trim() || "default";
      headers["x-pool-id"] = poolId;
    }
  } catch {
    // Ignore malformed local storage.
  }
  return headers;
}

async function sleep(ms) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function request(path, options = {}) {
  const { gameId, scope, ...fetchOptions } = options;
  const method = (fetchOptions.method || "GET").toUpperCase();
  const maxAttempts = method === "GET" ? 2 : 1;
  let lastError = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch(`${API_BASE}${path}`, {
        ...fetchOptions,
        headers: {
          "Content-Type": "application/json",
          ...getScopeHeaders(gameId, scope),
          ...(fetchOptions.headers || {}),
        },
        signal: controller.signal,
      });

      if (!res.ok) {
        if (attempt < maxAttempts && RETRYABLE_STATUS.has(res.status)) {
          await sleep(500);
          continue;
        }
        throw new Error(`API request failed: ${res.status}`);
      }

      if (res.status === 204) return null;
      return res.json();
    } catch (error) {
      lastError = error;
      if (attempt >= maxAttempts) break;
      await sleep(500);
    } finally {
      clearTimeout(timeout);
    }
  }

  throw lastError || new Error("API request failed");
}

export async function pingHealth() {
  return request("/health");
}

export async function fetchState(gameId, view, scope) {
  return request("/api/state", {
    gameId,
    scope,
    headers: view === "obs" ? { "x-view": "obs" } : undefined,
  });
}

export async function patchMain(payload, gameId) {
  return request("/api/main", {
    gameId,
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function patchCount(payload, gameId) {
  return request("/api/count", {
    gameId,
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function login(payload) {
  return request("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function register(payload) {
  return request("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function fetchAdminAnalyticsSummary() {
  return request("/api/admin/analytics/summary");
}

export async function fetchPublicStats() {
  return request("/api/public/stats");
}
