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

export function hasPermission(user, permission) {
  if (!permission) return true;
  return Array.isArray(user?.permissions) && user.permissions.includes(permission);
}

export function hasAnyPermission(user, permissions = []) {
  return permissions.some((permission) => hasPermission(user, permission));
}
