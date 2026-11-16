export class ApiError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

export async function request(path, { token, game, method = "GET", body, signal } = {}) {
  const response = await fetch(path, {
    method, signal,
    headers: { ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(game ? { "X-Game": game } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new ApiError(payload.error || `HTTP ${response.status}`, response.status);
  }
  return response.status === 204 ? null : response.json();
}

export const api = {
  login: (username, password) => request("/api/auth/login", { method: "POST", body: { username, password } }),
  session: (token) => request("/api/auth/session", { token }),
  logout: (token) => request("/api/auth/logout", { token, method: "POST" }),
  changePassword: (token, currentPassword, newPassword) => request("/api/auth/password", { token, method: "POST", body: { currentPassword, newPassword } }),
  state: (token, game, signal) => request("/api/state", { token, game, signal }),
  catalog: (game, signal) => request(`/api/characters?game=${encodeURIComponent(game)}`, { signal }),
  mutate: (token, game, item) => request("/api/counters/mutate", { token, game, method: "POST", body: item }),
  reset: (token, game, item) => request("/api/counters/reset", { token, game, method: "POST", body: item }),
};
