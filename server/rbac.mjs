export const PERMISSIONS = Object.freeze({
  STATE_READ: "state:read",
  STATE_WRITE: "state:write",
  COUNT_WRITE: "count:write",
  SETTINGS_WRITE: "settings:write",
  EQUIPMENT_WRITE: "equipment:write",
  OBS_PRESET_READ: "obs_preset:read",
  OBS_PRESET_WRITE: "obs_preset:write",
  MARKETPLACE_READ: "marketplace:read",
  MARKETPLACE_WRITE: "marketplace:write",
  MARKETPLACE_REVIEW: "marketplace:review",
  STREAM_SESSION_READ: "stream_session:read",
  STREAM_SESSION_WRITE: "stream_session:write",
  ANALYTICS_READ: "analytics:read",
  EVENTS_READ: "events:read",
  MODERATION_READ: "moderation:read",
  MODERATION_WRITE: "moderation:write",
  OPS_READ: "ops:read",
  METRICS_READ: "metrics:read",
  BACKUP_EXPORT: "backup:export",
  BACKUP_RESTORE: "backup:restore",
  MIGRATION_READ: "migration:read",
  MIGRATION_RUN: "migration:run",
  ROLE_MANAGE: "role:manage",
});

export const ROLE_ORDER = Object.freeze(["admin", "operator", "moderator", "analyst", "streamer"]);

const ROLE_PERMISSION_TABLE = Object.freeze({
  admin: new Set(Object.values(PERMISSIONS)),
  operator: new Set([
    PERMISSIONS.STATE_READ,
    PERMISSIONS.OBS_PRESET_READ,
    PERMISSIONS.MARKETPLACE_READ,
    PERMISSIONS.ANALYTICS_READ,
    PERMISSIONS.EVENTS_READ,
    PERMISSIONS.OPS_READ,
    PERMISSIONS.METRICS_READ,
    PERMISSIONS.BACKUP_EXPORT,
    PERMISSIONS.BACKUP_RESTORE,
    PERMISSIONS.MIGRATION_READ,
    PERMISSIONS.MIGRATION_RUN,
  ]),
  moderator: new Set([
    PERMISSIONS.STATE_READ,
    PERMISSIONS.MARKETPLACE_READ,
    PERMISSIONS.ANALYTICS_READ,
    PERMISSIONS.EVENTS_READ,
    PERMISSIONS.MODERATION_READ,
    PERMISSIONS.MODERATION_WRITE,
  ]),
  analyst: new Set([
    PERMISSIONS.STATE_READ,
    PERMISSIONS.MARKETPLACE_READ,
    PERMISSIONS.ANALYTICS_READ,
    PERMISSIONS.EVENTS_READ,
  ]),
  streamer: new Set([
    PERMISSIONS.STATE_READ,
    PERMISSIONS.STATE_WRITE,
    PERMISSIONS.COUNT_WRITE,
    PERMISSIONS.OBS_PRESET_READ,
    PERMISSIONS.OBS_PRESET_WRITE,
    PERMISSIONS.MARKETPLACE_READ,
    PERMISSIONS.STREAM_SESSION_READ,
    PERMISSIONS.STREAM_SESSION_WRITE,
  ]),
});

const WRITE_PERMISSIONS = new Set([
  PERMISSIONS.STATE_WRITE,
  PERMISSIONS.COUNT_WRITE,
  PERMISSIONS.SETTINGS_WRITE,
  PERMISSIONS.EQUIPMENT_WRITE,
  PERMISSIONS.OBS_PRESET_WRITE,
  PERMISSIONS.MARKETPLACE_WRITE,
  PERMISSIONS.MARKETPLACE_REVIEW,
  PERMISSIONS.STREAM_SESSION_WRITE,
  PERMISSIONS.MODERATION_WRITE,
  PERMISSIONS.BACKUP_RESTORE,
  PERMISSIONS.MIGRATION_RUN,
  PERMISSIONS.ROLE_MANAGE,
]);

function cleanText(value, maxLength = 160) {
  return String(value ?? "").trim().slice(0, maxLength);
}

export function normalizeRole(value) {
  const role = cleanText(value, 40).toLowerCase();
  return ROLE_ORDER.includes(role) ? role : "streamer";
}

export function normalizeStatus(value) {
  const status = cleanText(value, 40).toLowerCase();
  if (status === "suspended") return "suspended";
  if (status === "limited") return "limited";
  return "active";
}

export function normalizePermissionList(value = []) {
  const allowed = new Set(Object.values(PERMISSIONS));
  if (!Array.isArray(value)) return [];
  return Array.from(new Set(value.map((item) => cleanText(item, 80)).filter((item) => allowed.has(item))));
}

export function getPermissionsForUser(user = {}) {
  const role = normalizeRole(user.role);
  const status = normalizeStatus(user.status);
  if (status === "suspended") return [];

  const permissions = new Set(ROLE_PERMISSION_TABLE[role] || ROLE_PERMISSION_TABLE.streamer);
  for (const permission of normalizePermissionList(user.permissions)) permissions.add(permission);

  if (status === "limited") {
    for (const permission of Array.from(permissions)) {
      if (WRITE_PERMISSIONS.has(permission)) permissions.delete(permission);
    }
  }

  return Array.from(permissions).sort();
}

export function hasPermission(user = {}, permission) {
  if (!permission) return true;
  return getPermissionsForUser(user).includes(permission);
}

export function canWrite(user = {}) {
  return getPermissionsForUser(user).some((permission) => WRITE_PERMISSIONS.has(permission));
}

export function createSessionUser(user = {}) {
  const session = {
    username: cleanText(user.username, 80),
    role: normalizeRole(user.role),
    status: normalizeStatus(user.status),
    permissions: getPermissionsForUser(user),
  };
  return session.status === "suspended" ? null : session;
}

export function sanitizeRolePatch(input = {}) {
  const next = {};
  if (input.role != null) next.role = normalizeRole(input.role);
  if (input.permissions != null) next.permissions = normalizePermissionList(input.permissions);
  return next;
}
