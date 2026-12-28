export class ApiError extends Error {
  constructor(message, status, code = undefined) { super(message); this.status = status; this.code = code; }
}

/** @param {string} path @param {{token?: string, game?: string, method?: string, body?: unknown, signal?: AbortSignal}} [options] */
export async function request(path, { token, game, method = "GET", body, signal } = {}) {
  const response = await fetch(path, {
    method, signal,
    headers: { ...(path === "/api/auth/login" && { "X-Session-Mode": "remember" }), ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(game ? { "X-Game": game } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new ApiError(payload.error || `HTTP ${response.status}`, response.status, payload.code);
  }
  return response.status === 204 ? null : response.json();
}

export const api = {
  login: (username, password, turnstileToken = undefined) => request("/api/auth/login", { method: "POST", body: { username, password, turnstileToken } }),
  session: (token) => request("/api/auth/session", { token }),
  logout: (token) => request("/api/auth/logout", { token, method: "POST" }),
  state: (token, game, signal) => request("/api/state", { token, game, signal }),
  catalog: (game, signal) => request(`/api/characters?game=${encodeURIComponent(game)}`, { signal }),
  mutate: (token, game, item) => request("/api/counters/mutate", { token, game, method: "POST", body: item }),
  reset: (token, game, item) => request("/api/counters/reset", { token, game, method: "POST", body: item }),
};
