const API_BASE = import.meta.env.VITE_API_BASE || "";
const AUTH_STORAGE_KEY = "authUser";
const REQUEST_TIMEOUT_MS = 30000;
const RETRYABLE_STATUS = new Set([502, 503, 504]);

function getScopeHeaders() {
  const headers = {};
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
  const method = (options.method || "GET").toUpperCase();
  const maxAttempts = method === "GET" ? 2 : 1;
  let lastError = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch(`${API_BASE}${path}`, {
        headers: {
          "Content-Type": "application/json",
          ...getScopeHeaders(),
          ...(options.headers || {}),
        },
        ...options,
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

export async function fetchState() {
  return request("/api/state");
}

export async function patchMain(payload) {
  return request("/api/main", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function patchCount(payload) {
  return request("/api/count", {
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
