import { apiRequest } from "./client.js";

export function login(payload) {
  return apiRequest("/api/auth/login", { method: "POST", body: JSON.stringify(payload) });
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
