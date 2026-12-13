export function requireCollections(names, required) {
  const missing = required.filter((name) => !names.includes(name));
  if (missing.length) throw new Error(`Missing required collections: ${missing.join(", ")}`);
}

export function requireAvailableObjects(objects) {
  if (objects.some((entry) => !entry.file)) throw new Error("Backup incomplete: referenced Storage objects are unavailable");
}
