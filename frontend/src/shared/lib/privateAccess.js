import { PRIVATE_CAPABILITIES } from "../../../../shared/auth/capabilities.js";
export { PRIVATE_CAPABILITIES };

/** @param {object} user @param {import("../../../../shared/auth/capabilities.js").Capability} [capability] */
export function hasPrivateCapability(user, capability = PRIVATE_CAPABILITIES.CONTROL) {
  return Boolean(user?.privateCapabilities?.[capability]);
}

export function hasPrivateControlAccess(user) {
  return hasPrivateCapability(user, PRIVATE_CAPABILITIES.CONTROL);
}
