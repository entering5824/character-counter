import { useEffect, useMemo, useState } from "react";
import { login as loginApi, register as registerApi } from "./stateApi.js";
import { AuthContext } from "./authContext.js";
import { hasPermission } from "./rbac.js";

const AUTH_STORAGE_KEY = "authUser";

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

  useEffect(() => {
    const handleUnauthorized = () => setUser(null);
    window.addEventListener("auth:unauthorized", handleUnauthorized);
    return () => window.removeEventListener("auth:unauthorized", handleUnauthorized);
  }, []);

  const value = useMemo(() => ({
    user,
    isAuthenticated: Boolean(user),
    isAdmin: user?.role === "admin",
    isStreamer: user?.role === "streamer",
    can(permission) {
      return hasPermission(user, permission);
    },
    async login(username, password) {
      const res = await loginApi({ username, password });
      const nextUser = res?.user ? { ...res.user, token: res.token } : null;
      if (!nextUser?.token) throw new Error("login failed");
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextUser));
      setUser(nextUser);
      return nextUser;
    },
    async register(username, password, streamerProof) {
      await registerApi({ username, password, streamerProof });
    },
    logout() {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      setUser(null);
    },
  }), [user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
