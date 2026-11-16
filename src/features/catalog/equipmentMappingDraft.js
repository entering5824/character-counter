const STORAGE_PREFIX = "cc:equipment-mapping-draft";

function cleanMapping(value) {
  const mapping = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const next = {};
  for (const [character, equipmentId] of Object.entries(mapping)) {
    const cleanCharacter = String(character ?? "").trim();
    if (!cleanCharacter) continue;
    next[cleanCharacter] = String(equipmentId ?? "").trim();
  }
  return next;
}

function storageKey(gameId) {
  return `${STORAGE_PREFIX}:${encodeURIComponent(String(gameId || "zzz").toLowerCase())}`;
}

export function buildEquipmentMappingOperations(savedMapping, draftMapping, characterNames = null) {
  const saved = cleanMapping(savedMapping);
  const draft = cleanMapping(draftMapping);
  const allowed = Array.isArray(characterNames) ? new Set(characterNames) : null;
  const names = new Set([...Object.keys(saved), ...Object.keys(draft)]);
  const operations = [];

  for (const character of names) {
    if (allowed && !allowed.has(character)) continue;
    const before = saved[character] || "";
    const after = draft[character] || "";
    if (before === after) continue;
    operations.push(after
      ? { character, operation: "set", equipmentId: after }
      : { character, operation: "unset" });
  }

  return operations.sort((a, b) => a.character.localeCompare(b.character, "vi"));
}

export function applyEquipmentMappingOperations(mapping, operations) {
  const next = cleanMapping(mapping);
  for (const item of operations ?? []) {
    const character = String(item?.character ?? "").trim();
    if (!character) continue;
    if (item.operation === "unset") delete next[character];
    else if (item.operation === "set") next[character] = String(item.equipmentId ?? "").trim();
  }
  return next;
}

export function hydrateEquipmentMapping(serverMapping, characterNames, defaultMapping = {}) {
  const server = cleanMapping(serverMapping);
  const defaults = cleanMapping(defaultMapping);
  const next = {};
  for (const character of characterNames ?? []) {
    next[character] = server[character] || defaults[character] || "";
  }
  return next;
}

export function readEquipmentMappingDraft(gameId) {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(storageKey(gameId));
    if (!raw) return null;
    const value = JSON.parse(raw);
    const baseRevision = Number(value?.baseRevision);
    if (!Number.isInteger(baseRevision) || baseRevision < 0) return null;
    return {
      baseRevision,
      savedMapping: cleanMapping(value.savedMapping),
      draftMapping: cleanMapping(value.draftMapping),
      updatedAt: String(value.updatedAt || ""),
    };
  } catch {
    return null;
  }
}

export function writeEquipmentMappingDraft(gameId, value) {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(storageKey(gameId), JSON.stringify({
      baseRevision: Math.max(0, Math.trunc(Number(value?.baseRevision) || 0)),
      savedMapping: cleanMapping(value?.savedMapping),
      draftMapping: cleanMapping(value?.draftMapping),
      updatedAt: new Date().toISOString(),
    }));
  } catch {
    // Keep the in-memory draft usable when local storage is unavailable.
  }
}

export function clearEquipmentMappingDraft(gameId) {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.removeItem(storageKey(gameId));
  } catch {
    // Ignore storage cleanup failures.
  }
}
