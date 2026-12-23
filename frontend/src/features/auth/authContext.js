import { createContext, useContext } from "react";

// Keep the context identity independent of provider component reloads.
export const AuthContext = createContext(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
