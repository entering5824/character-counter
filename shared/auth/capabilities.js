export const PRIVATE_CAPABILITIES = Object.freeze({
  CONTROL: "control",
  SETTINGS: "settings",
  ANALYTICS: "analytics",
  CATALOG: "catalog",
  OPERATIONS: "operations",
});

/** @typedef {(typeof PRIVATE_CAPABILITIES)[keyof typeof PRIVATE_CAPABILITIES]} Capability */
