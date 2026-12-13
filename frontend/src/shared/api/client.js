import { normalizeGameId } from "../lib/games/registry.js";
import {
  API_REQUEST_TIMEOUT_MS,
  API_RETRYABLE_STATUS,
  API_RETRY_DELAY_MS,
  AUTH_STORAGE_KEY,
  AUTH_UNAUTHORIZED_EVENT,
} from "@/shared/config/api.js";
const inFlightGetRequests = new Map();

function getStoredAuth() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearRejectedAuth(authorization) {
  const token = getStoredAuth()?.token;
  if (!token || authorization !== `Bearer ${token}`) return;
  localStorage.removeItem(AUTH_STORAGE_KEY);
  window.dispatchEvent(new Event(AUTH_UNAUTHORIZED_EVENT));
}

function getScopeHeaders(gameId, explicitScope, anonymous = false) {
  const headers = gameId ? { "x-game": normalizeGameId(gameId) } : {};
  if (explicitScope?.owner) headers["x-owner"] = String(explicitScope.owner).trim();
  const auth = getStoredAuth();
  if (!anonymous && auth?.token) headers.Authorization = `Bearer ${auth.token}`;
  return headers;
}

function getRequestIdentity(path, options = {}) {
  const authToken = options.anonymous ? "anonymous" : getStoredAuth()?.token || "anonymous";
  const gameId = options.gameId ? normalizeGameId(options.gameId) : "";
  const owner = String(options.scope?.owner || "").trim().toLowerCase();
  const view = String(options.headers?.["x-view"] || "");
  return `${path}|${gameId}|${owner}|${view}|${authToken}`;
}

export function dedupeGetRequest(path, options, loader) {
  const key = getRequestIdentity(path, options);
  const existing = inFlightGetRequests.get(key);
  if (existing) return existing;
  const pending = Promise.resolve().then(loader).finally(() => {
    if (inFlightGetRequests.get(key) === pending) inFlightGetRequests.delete(key);
  });
  inFlightGetRequests.set(key, pending);
  return pending;
}

async function sleep(ms) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

/** @param {string} path @param {Omit<RequestInit, "headers"> & { headers?: Record<string, string>, gameId?: string, scope?: object, anonymous?: boolean, retryDelays?: number[], retryableStatus?: Set<number> }} [options] */
export async function apiRequest(path, options = {}) {
  const {
    gameId, scope, anonymous = false, signal: externalSignal,
    retryDelays = [API_RETRY_DELAY_MS], retryableStatus = API_RETRYABLE_STATUS,
    ...fetchOptions
  } = options;
  const method = (fetchOptions.method || "GET").toUpperCase();
  /** @type {Record<string, string>} */
  const headers = {
    "Content-Type": "application/json",
    ...getScopeHeaders(gameId, scope, anonymous),
    ...(fetchOptions.headers || {}),
  };
  const maxAttempts = method === "GET" ? retryDelays.length + 1 : 1;
  let lastError = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const abortFromExternal = () => controller.abort(externalSignal?.reason);
    if (externalSignal?.aborted) abortFromExternal();
    else externalSignal?.addEventListener("abort", abortFromExternal, { once: true });
    const timeout = setTimeout(() => controller.abort(), API_REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(path, {
        ...fetchOptions,
        headers,
        signal: controller.signal,
      });

      if (!response.ok) {
        if (response.status === 401 && !anonymous) clearRejectedAuth(headers.Authorization);
        if (attempt < maxAttempts && retryableStatus.has(response.status)) {
          await sleep(retryDelays[attempt - 1]);
          continue;
        }
        let payload = null;
        try {
          payload = await response.json();
        } catch {
          payload = null;
        }
        const error = new Error(payload?.error || `API request failed: ${response.status}`);
        error.status = response.status;
        error.payload = payload;
        throw error;
      }

      if (response.status === 204) return null;
      return response.json();
    } catch (error) {
      lastError = error;
      if (externalSignal?.aborted || attempt >= maxAttempts || error?.status != null
        || !(controller.signal.aborted || error instanceof TypeError)) break;
      await sleep(retryDelays[attempt - 1]);
    } finally {
      clearTimeout(timeout);
      externalSignal?.removeEventListener("abort", abortFromExternal);
    }
  }

  throw lastError || new Error("API request failed");
}

export function pingHealth() {
  return apiRequest("/health");
}
