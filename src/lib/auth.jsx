import { useMemo, useState } from "react";
import { login as loginApi, register as registerApi } from "./stateApi.js";
import { AuthContext } from "./authContext.js";

const AUTH_STORAGE_KEY = "authUser";
const DEFAULT_POOL_ID = "default";

function readStoredUser() {
  const raw = localStorage.getItem(AUTH_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed?.username || !parsed?.role) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);
  const [poolId, setPoolIdState] = useState(() => {
    const stored = readStoredUser();
    if (!stored?.username) return DEFAULT_POOL_ID;
    return String(localStorage.getItem(`activePoolId:${stored.username}`) || DEFAULT_POOL_ID);
  });

  const value = useMemo(() => ({
    user,
    poolId,
    isAuthenticated: Boolean(user),
    isAdmin: user?.role === "admin",
    isStreamer: user?.role === "streamer",
    async login(username, password) {
      const res = await loginApi({ username, password });
      const nextUser = res?.user ?? null;
      if (!nextUser) throw new Error("login failed");
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextUser));
      const poolKey = `activePoolId:${nextUser.username}`;
      const nextPoolId = String(localStorage.getItem(poolKey) || DEFAULT_POOL_ID);
      localStorage.setItem(poolKey, nextPoolId);
      setUser(nextUser);
      setPoolIdState(nextPoolId);
      return nextUser;
    },
    async register(username, password, streamerProof) {
      await registerApi({ username, password, streamerProof });
    },
    logout() {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      setUser(null);
      setPoolIdState(DEFAULT_POOL_ID);
    },
    setPoolId(nextPoolId) {
      if (!user?.username) return;
      const normalized = String(nextPoolId || "").trim() || DEFAULT_POOL_ID;
      const poolKey = `activePoolId:${user.username}`;
      localStorage.setItem(poolKey, normalized);
      setPoolIdState(normalized);
    },
  }), [poolId, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

