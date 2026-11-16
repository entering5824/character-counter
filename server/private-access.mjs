export const PRIVATE_CONTROL_USERNAME = "hxrmtgenter";

export const PRIVATE_CAPABILITIES = Object.freeze({
  CONTROL: "control",
  SETTINGS: "settings",
  ANALYTICS: "analytics",
  CATALOG: "catalog",
  OPERATIONS: "operations",
});

const OWNER_CAPABILITIES = Object.freeze({
  [PRIVATE_CAPABILITIES.CONTROL]: true,
  [PRIVATE_CAPABILITIES.SETTINGS]: true,
  [PRIVATE_CAPABILITIES.ANALYTICS]: true,
  [PRIVATE_CAPABILITIES.CATALOG]: true,
  [PRIVATE_CAPABILITIES.OPERATIONS]: true,
});

const NO_PRIVATE_CAPABILITIES = Object.freeze({
  [PRIVATE_CAPABILITIES.CONTROL]: false,
  [PRIVATE_CAPABILITIES.SETTINGS]: false,
  [PRIVATE_CAPABILITIES.ANALYTICS]: false,
  [PRIVATE_CAPABILITIES.CATALOG]: false,
  [PRIVATE_CAPABILITIES.OPERATIONS]: false,
});

export function isPrivateControlOwner(user) {
  return Boolean(user?.username) && String(user.username).trim() === PRIVATE_CONTROL_USERNAME;
}

export function getPrivateCapabilities(user) {
  return isPrivateControlOwner(user) ? { ...OWNER_CAPABILITIES } : { ...NO_PRIVATE_CAPABILITIES };
}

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
