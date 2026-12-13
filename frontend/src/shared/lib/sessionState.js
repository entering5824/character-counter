export function readSessionState(key, fallback) {
  try {
    const value = sessionStorage.getItem(key);
    return value == null ? fallback : JSON.parse(value);
  } catch {
    return fallback;
  }
}
