import test from 'node:test';
import assert from 'node:assert/strict';
import { inventoryChanges, sha256 } from '../../scripts/backup/lib/storage-backup.mjs';

test('storage backup detects added, removed and modified objects', () => {
  const item = { storagePath: 'folder/a.png', id: '1', updated_at: 'old', metadata: { eTag: 'etag', size: 4 } };
  assert.deepEqual(inventoryChanges([item], [{ ...item, metadata: { ...item.metadata } }]), []);
  assert.deepEqual(inventoryChanges([item], [{ ...item, updated_at: 'new' }, { ...item, storagePath: 'new.png' }]), ['folder/a.png', 'new.png']);
  assert.deepEqual(inventoryChanges([item], []), ['folder/a.png']);
  assert.notEqual(sha256('one'), sha256('two'));
});
