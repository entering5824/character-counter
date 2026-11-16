export const PRIVATE_CONTROL_USERNAME = "hxrmtgenter";

export const PRIVATE_CAPABILITIES = Object.freeze({
  CONTROL: "control",
  SETTINGS: "settings",
  ANALYTICS: "analytics",
  CATALOG: "catalog",
  OPERATIONS: "operations",
});

export function hasPrivateCapability(user, capability = PRIVATE_CAPABILITIES.CONTROL) {
  return Boolean(user?.privateCapabilities?.[capability]);
}

export function hasPrivateControlAccess(user) {
  return hasPrivateCapability(user, PRIVATE_CAPABILITIES.CONTROL);
}
