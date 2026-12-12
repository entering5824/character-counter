import { canonicalGameId } from '../../../../shared/gameIds.js';
export function scoreSnapshotKey({ owner, game, counterId = 'default' }) {
  return `cc:scores:v2:${encodeURIComponent(owner || 'anonymous')}:${canonicalGameId(game) || 'zzz'}:${encodeURIComponent(counterId)}`;
}
export function readScoreSnapshot(scope, storage = globalThis.localStorage) {
  try { const raw = storage?.getItem(scoreSnapshotKey(scope)); return raw ? JSON.parse(raw) : {}; } catch { return {}; }
}
export function writeScoreSnapshot(scope, value, storage = globalThis.localStorage) {
  try { storage?.setItem(scoreSnapshotKey(scope), JSON.stringify(value)); } catch { /* Offline queue is stored independently. */ }
}
