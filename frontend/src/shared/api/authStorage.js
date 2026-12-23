import { AUTH_STORAGE_KEY } from "../config/api.js";

function currentStorage() {
  return globalThis.sessionStorage?.getItem(AUTH_STORAGE_KEY) ? sessionStorage : localStorage;
}

export function readStoredUser(value) {
  try {
    const raw = value === undefined ? currentStorage().getItem(AUTH_STORAGE_KEY) : value;
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.username || !parsed?.role || !parsed?.token) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveLogin(user, remember) {
  const storage = remember ? localStorage : sessionStorage;
  storage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
  if (remember) sessionStorage.removeItem(AUTH_STORAGE_KEY);
  else localStorage.removeItem(AUTH_STORAGE_KEY);
}

export function refreshStoredUser(user) {
  currentStorage().setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
}

export function forgetUser(token) {
  if (token && readStoredUser()?.token === token) currentStorage().removeItem(AUTH_STORAGE_KEY);
}
