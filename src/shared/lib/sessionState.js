import { useEffect, useState } from "react";

export function readSessionState(key, fallback) {
  try {
    const value = sessionStorage.getItem(key);
    return value == null ? fallback : JSON.parse(value);
  } catch {
    return fallback;
  }
}

export function useSessionState(key, fallback) {
  const [value, setValue] = useState(() => readSessionState(key, fallback));
  useEffect(() => {
    try { sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* Storage may be unavailable. */ }
  }, [key, value]);
  return [value, setValue];
}
