import { createHash } from 'node:crypto';

export const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

// A changed ETag, size, id or modification time means this isn't the same snapshot.
export function inventoryChanges(before, after) {
  const byPath = new Map(after.map((item) => [item.storagePath, item]));
  const changed = [];
  for (const item of before) {
    const next = byPath.get(item.storagePath);
    if (!next || item.id !== next.id || item.updated_at !== next.updated_at || item.metadata?.eTag !== next.metadata?.eTag || item.metadata?.size !== next.metadata?.size) changed.push(item.storagePath);
    byPath.delete(item.storagePath);
  }
  return [...changed, ...byPath.keys()].sort();
}
