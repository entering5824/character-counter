import { readStoredUser, saveLogin, refreshStoredUser, forgetUser } from "@/shared/api/authStorage.js";
import { useCallback, useEffect, useMemo, useState } from "react";
import { login as loginApi, logout as logoutApi, session as sessionApi } from "@/shared/api/authApi.js";
import { hasPrivateCapability as userHasPrivateCapability } from "@/shared/lib/privateAccess.js";
import { AUTH_STORAGE_KEY, AUTH_UNAUTHORIZED_EVENT } from "@/shared/config/api.js";
import { AuthContext } from "@/features/auth/authContext.js";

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
    let retry;
    const verify = (stored) => {
      clearTimeout(retry);
      if (!stored) return handleUnauthorized();
      setAuthReady(false);
      setSessionVerified(false);
      sessionApi(stored.token)
      .then((res) => {
        if (!active || readStoredUser()?.token !== stored.token) return;
        const verifiedUser = res?.user ? { ...res.user, token: stored.token } : null;
        if (!verifiedUser?.username) throw new Error("invalid session");
        try { refreshStoredUser(verifiedUser); }
        catch { /* The existing token is still valid if the cache is full. */ }
        setUser(verifiedUser);
        setSessionVerified(true);
        setAuthReady(true);
      })
      .catch((error) => {
        if (!active || readStoredUser()?.token !== stored.token) return;
        if (!error.status || error.status >= 500 || [408, 429].includes(error.status)) {
          // Keep private routes gated until the session can be verified.
          retry = setTimeout(() => {
            if (active && readStoredUser()?.token === stored.token) verify(stored);
          }, 5000);
          return;
        }
        forgetUser(stored.token);
        handleUnauthorized();
      });
    };
    const onStorage = (event) => {
      if (event.key !== null && event.key !== AUTH_STORAGE_KEY) return;
      if (event.storageArea === localStorage && sessionStorage.getItem(AUTH_STORAGE_KEY)) return;
      const stored = readStoredUser();
      if (event.key !== null && readStoredUser(event.oldValue)?.token === readStoredUser(event.newValue)?.token) return;
      verify(stored);
    };
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    window.addEventListener("storage", onStorage);
    verify(readStoredUser());

    return () => {
      active = false;
      clearTimeout(retry);
      window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const login = useCallback(async (username, password, remember = false, turnstileToken = undefined) => {
    const res = await loginApi({ username, password, turnstileToken }, remember);
    const nextUser = res?.user ? { ...res.user, token: res.token } : null;
    if (!nextUser?.token) throw new Error("login failed");
    saveLogin(nextUser, remember);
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
        forgetUser(user.token);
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
