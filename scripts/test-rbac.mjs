import assert from "node:assert/strict";
import {
  PERMISSIONS,
  createSessionUser,
  getPermissionsForUser,
  hasPermission,
  normalizeRole,
  normalizeStatus,
  sanitizeRolePatch,
} from "../server/rbac.mjs";

assert.equal(normalizeRole("admin"), "admin");
assert.equal(normalizeRole("operator"), "operator");
assert.equal(normalizeRole("bad"), "streamer");
assert.equal(normalizeStatus("limited"), "limited");
assert.equal(normalizeStatus("bad"), "active");

const admin = createSessionUser({ username: "root", role: "admin", status: "active" });
assert.equal(hasPermission(admin, PERMISSIONS.BACKUP_RESTORE), true);
assert.equal(hasPermission(admin, PERMISSIONS.ROLE_MANAGE), true);

const streamer = createSessionUser({ username: "alice", role: "streamer", status: "active" });
assert.equal(hasPermission(streamer, PERMISSIONS.STATE_WRITE), true);
assert.equal(hasPermission(streamer, PERMISSIONS.ANALYTICS_READ), false);

const limitedStreamer = createSessionUser({ username: "bob", role: "streamer", status: "limited" });
assert.equal(hasPermission(limitedStreamer, PERMISSIONS.STATE_READ), true);
assert.equal(hasPermission(limitedStreamer, PERMISSIONS.STATE_WRITE), false);
assert.equal(hasPermission(limitedStreamer, PERMISSIONS.OBS_PRESET_WRITE), false);

assert.equal(createSessionUser({ username: "eve", role: "admin", status: "suspended" }), null);

const analyst = createSessionUser({ username: "ana", role: "analyst", status: "active" });
assert.equal(hasPermission(analyst, PERMISSIONS.ANALYTICS_READ), true);
assert.equal(hasPermission(analyst, PERMISSIONS.BACKUP_EXPORT), false);

const custom = createSessionUser({ username: "custom", role: "streamer", permissions: [PERMISSIONS.ANALYTICS_READ, "bad"] });
assert.equal(hasPermission(custom, PERMISSIONS.ANALYTICS_READ), true);
assert.equal(getPermissionsForUser(custom).includes("bad"), false);

assert.deepEqual(sanitizeRolePatch({ role: "operator", permissions: [PERMISSIONS.METRICS_READ, "x"] }), {
  role: "operator",
  permissions: [PERMISSIONS.METRICS_READ],
});

console.log("[test-rbac] all assertions passed");
