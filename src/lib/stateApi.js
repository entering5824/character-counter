const API_BASE = import.meta.env.VITE_API_BASE || "";
const AUTH_STORAGE_KEY = "authUser";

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

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...getScopeHeaders(),
      ...(options.headers || {}),
    },
    ...options,
  });

  if (!res.ok) {
    throw new Error(`API request failed: ${res.status}`);
  }

  if (res.status === 204) return null;
  return res.json();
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
