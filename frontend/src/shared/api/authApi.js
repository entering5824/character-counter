import { apiRequest } from "./client.js";

export function registrationClosed() {
  return typeof document !== "undefined" && !!document.querySelector('meta[name="cc-registration"][content="closed"]');
}

export function login(payload, remember = false) {
  return apiRequest("/api/auth/login", {
    method: "POST", headers: { "X-Session-Mode": remember ? "remember" : "browser" },
    body: JSON.stringify(payload),
  });
}

export function register(payload) {
  return apiRequest("/api/auth/register", { method: "POST", body: JSON.stringify(payload) });
}

export function logout(token) {
  return apiRequest("/api/auth/logout", {
    method: "POST",
    headers: { Authorization: `Bearer ${token || ""}` },
  });
}

export function session(token) {
  return apiRequest("/api/auth/session", {
    headers: { Authorization: `Bearer ${token || ""}` },
  });
}
