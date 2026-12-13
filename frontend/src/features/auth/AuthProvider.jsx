/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { login as loginApi, logout as logoutApi, session as sessionApi } from "@/shared/api/authApi.js";
import { hasPrivateCapability as userHasPrivateCapability } from "@/shared/lib/privateAccess.js";
import { AUTH_STORAGE_KEY, AUTH_UNAUTHORIZED_EVENT } from "@/shared/config/api.js";

export const AuthContext = createContext(null);

function readStoredUser(value) {
  try {
    const raw = value === undefined ? localStorage.getItem(AUTH_STORAGE_KEY) : value;
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.username || !parsed?.role || !parsed?.token) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);
  const [sessionVerified, setSessionVerified] = useState(false);
  const [authReady, setAuthReady] = useState(() => !readStoredUser()?.token);

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
      setSessionVerified(false);
      setAuthReady(true);
    };
    let active = true;
    const verify = (stored) => {
      if (!stored) return handleUnauthorized();
      setAuthReady(false);
      setSessionVerified(false);
      sessionApi(stored.token)
      .then((res) => {
        if (!active || readStoredUser()?.token !== stored.token) return;
        const verifiedUser = res?.user ? { ...res.user, token: stored.token } : null;
        if (!verifiedUser?.username) throw new Error("invalid session");
        try { localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(verifiedUser)); }
        catch { /* The existing token is still valid if the cache is full. */ }
        setUser(verifiedUser);
        setSessionVerified(true);
        setAuthReady(true);
      })
      .catch(() => {
        if (!active || readStoredUser()?.token !== stored.token) return;
        localStorage.removeItem(AUTH_STORAGE_KEY);
        handleUnauthorized();
      });
    };
    const onStorage = (event) => {
      if (event.key !== null && event.key !== AUTH_STORAGE_KEY) return;
      const stored = readStoredUser();
      if (event.key !== null && readStoredUser(event.oldValue)?.token === readStoredUser(event.newValue)?.token) return;
      verify(stored);
    };
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    window.addEventListener("storage", onStorage);
    verify(readStoredUser());

    return () => {
      active = false;
      window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const login = useCallback(async (username, password) => {
    const res = await loginApi({ username, password });
    const nextUser = res?.user ? { ...res.user, token: res.token } : null;
    if (!nextUser?.token) throw new Error("login failed");
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextUser));
    setUser(nextUser);
    setSessionVerified(true);
    setAuthReady(true);
    return nextUser;
  }, []);
  const logout = useCallback(async () => {
    try {
      await logoutApi(user?.token);
    } finally {
      if (readStoredUser()?.token === user?.token) {
        localStorage.removeItem(AUTH_STORAGE_KEY);
        setUser(null);
        setSessionVerified(false);
        setAuthReady(true);
      }
    }
  }, [user?.token]);
  const value = useMemo(() => ({
    user,
    authReady,
    isAuthenticated: Boolean(user),
    hasPrivateCapability(capability) {
      return Boolean(sessionVerified && userHasPrivateCapability(user, capability));
    },
    login,
    logout,
  }), [authReady, sessionVerified, user, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
