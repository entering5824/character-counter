import { canonicalGameId } from '../../../../shared/games/ids.js';
export function scoreSnapshotKey({ owner, game, counterId = 'default' }) {
  return `cc:scores:v2:${encodeURIComponent(owner || 'anonymous')}:${canonicalGameId(game) || 'zzz'}:${encodeURIComponent(counterId)}`;
}
/** @param {object} scope @param {Pick<Storage, "getItem">} [storage] */
export function readScoreSnapshot(scope, storage = globalThis.localStorage) {
  try { const raw = storage?.getItem(scoreSnapshotKey(scope)); return raw ? JSON.parse(raw) : {}; } catch { return {}; }
}
/** @param {object} scope @param {unknown} value @param {Pick<Storage, "setItem">} [storage] */
export function writeScoreSnapshot(scope, value, storage = globalThis.localStorage) {
  try { storage?.setItem(scoreSnapshotKey(scope), JSON.stringify(value)); } catch { /* Offline queue is stored independently. */ }
}
