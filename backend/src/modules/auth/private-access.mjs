const USER_PERMISSIONS = ["state:read", "state:write", "count:write", "obs_preset:read", "obs_preset:write", "stream_session:read", "stream_session:write"];
const ADMIN_PERMISSIONS = [...USER_PERMISSIONS, "equipment:write", "marketplace:read", "marketplace:write", "marketplace:review", "analytics:read", "events:read", "moderation:read", "moderation:write", "ops:read", "metrics:read", "backup:export", "role:manage"];
const required = {
  control: ["role:manage"], settings: ["equipment:write"], analytics: ["analytics:read"],
  catalog: ["equipment:write"], operations: ["ops:read", "backup:export"],
};

export function serializeUser(user) {
  const role = user.role === "admin" ? "admin" : "user";
  const admin = user.active !== false && role === "admin";
  const allowed = admin ? ADMIN_PERMISSIONS : USER_PERMISSIONS;
  const permissions = user.permissions === undefined ? [...allowed] : allowed.filter(p => Array.isArray(user.permissions) && user.permissions.includes(p));
  const privateCapabilities = Object.fromEntries(Object.entries(required).map(([name, needs]) => [name, admin && needs.every(p => permissions.includes(p))]));
  return {
    id: String(user._id ?? ""), username: String(user.username ?? ""), role,
    active: user.active !== false, privateControl: privateCapabilities.control, privateCapabilities, permissions,
    createdAt: user.createdAt ?? null, updatedAt: user.updatedAt ?? null,
  };
}
