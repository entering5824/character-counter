import { normalizeGameId } from "./games/registry.js";

const API_BASE = "";
const AUTH_STORAGE_KEY = "authUser";
const REQUEST_TIMEOUT_MS = 30000;
const RETRYABLE_STATUS = new Set([502, 503, 504]);

function getStoredAuth() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function clearRejectedAuth() {
  if (!getStoredAuth()?.token) return;
  localStorage.removeItem(AUTH_STORAGE_KEY);
  window.dispatchEvent(new Event("auth:unauthorized"));
}

function getScopeHeaders(gameId, explicitScope) {
  const headers = gameId ? { "x-game": normalizeGameId(gameId) } : {};

  if (explicitScope?.owner) {
    // Public read scopes are still allowed for public profiles and OBS Browser Sources.
    // Write/admin endpoints derive the owner from the authenticated token.
    headers["x-owner"] = String(explicitScope.owner).trim();
    return headers;
  }

  const auth = getStoredAuth();
  if (auth?.token) {
    headers.Authorization = `Bearer ${auth.token}`;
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
        let payload = null;
        try {
          payload = await res.json();
        } catch {
          payload = null;
        }
        const message = payload?.error || `API request failed: ${res.status}`;
        const error = new Error(message);
        error.status = res.status;
        error.payload = payload;
        throw error;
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

async function requestText(path, options = {}) {
  const { gameId, scope, ...fetchOptions } = options;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...fetchOptions,
      headers: {
        ...getScopeHeaders(gameId, scope),
        ...(fetchOptions.headers || {}),
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      const error = new Error(`API request failed: ${res.status}`);
      error.status = res.status;
      throw error;
    }
    return res.text();
  } finally {
    clearTimeout(timeout);
  }
}

export async function pingHealth() {
  return request("/health");
}

export async function fetchState(gameId, view, scope) {
  const state = await request("/api/state", {
    gameId,
    scope,
    headers: view === "obs" ? { "x-view": "obs" } : undefined,
  });
  if (state?.authenticated === false) clearRejectedAuth();
  return state;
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

export async function patchEquipmentLinks(gameId, mapping) {
  return request("/api/admin/equipment-links", {
    gameId,
    method: "PATCH",
    body: JSON.stringify({ mapping }),
  });
}

export async function fetchAdminEvents(params = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value != null && value !== "") query.set(key, String(value));
  }
  const suffix = query.toString() ? `?${query.toString()}` : "";
  return request(`/api/admin/events${suffix}`);
}

export async function fetchAdminAnalyticsSummary(filters = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value != null && value !== "") query.set(key, String(value));
  }
  const suffix = query.toString() ? `?${query.toString()}` : "";
  return request(`/api/admin/analytics/summary${suffix}`);
}

export async function fetchPublicStats() {
  return request("/api/public/stats");
}

export async function fetchModerationOwners() {
  return request("/api/admin/moderation/owners");
}

export async function updateModerationOwner(username, payload) {
  return request(`/api/admin/moderation/owners/${encodeURIComponent(username)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function fetchObsPresets(gameId) {
  return request("/api/obs-presets", { gameId });
}

export async function saveObsPresetRemote(gameId, preset) {
  return request(`/api/obs-presets/${encodeURIComponent(preset.id)}`, {
    gameId,
    method: "PUT",
    body: JSON.stringify({ preset }),
  });
}

export async function deleteObsPresetRemote(gameId, id) {
  return request(`/api/obs-presets/${encodeURIComponent(id)}`, {
    gameId,
    method: "DELETE",
  });
}

export async function fetchMarketplacePresets(gameId, admin = false) {
  return request(admin ? "/api/admin/obs-preset-marketplace" : "/api/public/obs-preset-marketplace", { gameId });
}

export async function saveMarketplacePreset(gameId, preset) {
  return request(`/api/admin/obs-preset-marketplace/${encodeURIComponent(preset.id)}`, {
    gameId,
    method: "PUT",
    body: JSON.stringify({ preset }),
  });
}

export async function deleteMarketplacePreset(gameId, id) {
  return request(`/api/admin/obs-preset-marketplace/${encodeURIComponent(id)}`, {
    gameId,
    method: "DELETE",
  });
}

export async function fetchStreamSessions(gameId) {
  return request("/api/stream-sessions", { gameId });
}

export async function saveStreamSessionRemote(gameId, session) {
  return request(`/api/stream-sessions/${encodeURIComponent(session.id)}`, {
    gameId,
    method: "PUT",
    body: JSON.stringify({ session }),
  });
}

export async function deleteStreamSessionRemote(gameId, id) {
  return request(`/api/stream-sessions/${encodeURIComponent(id)}`, {
    gameId,
    method: "DELETE",
  });
}
export async function fetchAdminOpsHealth() {
  return request("/api/admin/ops/health");
}

export async function fetchAdminOpsMetrics() {
  return request("/api/admin/ops/metrics");
}

export async function fetchAdminBackup(filters = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value != null && value !== "") query.set(key, String(value));
  }
  const suffix = query.toString() ? `?${query.toString()}` : "";
  return request(`/api/admin/ops/backup${suffix}`);
}

export async function fetchAdminAuditCsv(filters = {}) {
  const query = new URLSearchParams({ format: "csv" });
  for (const [key, value] of Object.entries(filters)) {
    if (value != null && value !== "") query.set(key, String(value));
  }
  return requestText(`/api/admin/audit/export?${query.toString()}`);
}

export async function fetchMigrationState() {
  return request("/api/admin/ops/migrations");
}

export async function runMigrations() {
  return request("/api/admin/ops/migrations/run", { method: "POST", body: JSON.stringify({}) });
}

export async function reviewMarketplacePreset(id, payload) {
  return request(`/api/admin/obs-preset-marketplace/${encodeURIComponent(id)}/review`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}
