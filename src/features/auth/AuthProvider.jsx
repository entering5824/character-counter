/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { login as loginApi, logout as logoutApi, session as sessionApi } from "@/shared/api/authApi.js";
import { hasPrivateCapability as userHasPrivateCapability } from "@/shared/lib/privateAccess.js";
import { AUTH_STORAGE_KEY, AUTH_UNAUTHORIZED_EVENT } from "@/shared/config/api.js";

export const AuthContext = createContext(null);

function readStoredUser() {
  const raw = localStorage.getItem(AUTH_STORAGE_KEY);
  if (!raw) return null;
  try {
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
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
  }, []);

  useEffect(() => {
    const stored = readStoredUser();
    if (!stored?.token) {
      setSessionVerified(false);
      setAuthReady(true);
      return undefined;
    }

    let active = true;
    sessionApi(stored.token)
      .then((res) => {
        if (!active) return;
        const verifiedUser = res?.user ? { ...res.user, token: stored.token } : null;
        if (!verifiedUser?.token) throw new Error("invalid session");
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(verifiedUser));
        setUser(verifiedUser);
        setSessionVerified(true);
        setAuthReady(true);
      })
      .catch(() => {
        if (!active) return;
        localStorage.removeItem(AUTH_STORAGE_KEY);
        setUser(null);
        setSessionVerified(false);
        setAuthReady(true);
      });

    return () => {
      active = false;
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
      localStorage.removeItem(AUTH_STORAGE_KEY);
      setUser(null);
      setSessionVerified(false);
      setAuthReady(true);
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
