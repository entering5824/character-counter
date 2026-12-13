import { serializeUser } from "../src/modules/auth/sessions.mjs";

import { PRIVATE_CAPABILITIES } from "../../shared/auth/capabilities.js";
export { PRIVATE_CAPABILITIES };

export function isPrivateControlOwner(user) {
  return getPrivateCapabilities(user).control;
}

export function getPrivateCapabilities(user) {
  return serializeUser(user || {}).privateCapabilities;
}

/** @param {object} user @param {import("../../shared/auth/capabilities.js").Capability} [capability] */
export function hasPrivateCapability(user, capability = PRIVATE_CAPABILITIES.CONTROL) {
  if (!Object.values(PRIVATE_CAPABILITIES).includes(capability)) return false;
  return getPrivateCapabilities(user)[capability] === true;
}

// Backward-compatible semantic used by existing callers. New code should prefer
// an explicit capability so private surfaces can diverge later without another
// authorization refactor.
export function hasPrivateControlAccess(user) {
  return hasPrivateCapability(user, PRIVATE_CAPABILITIES.CONTROL);
}
