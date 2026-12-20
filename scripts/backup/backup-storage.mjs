import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { getConfig } from '../ops/config.mjs';
import { listStorageTreeFiles } from '../../backend/src/modules/assets/storage-list.mjs';
import { inventoryChanges, sha256 } from './lib/storage-backup.mjs';

const config = getConfig();
if (!config.supabaseUrl || !config.supabaseServiceRoleKey) throw new Error('Supabase URL and server key are required');
const destination = path.resolve(process.argv[2] || `.backups.local/storage-${new Date().toISOString().replace(/[:.]/g, '-')}`);
await fs.mkdir(path.dirname(destination), { recursive: true });
// Never reuse or overwrite an existing backup directory.
await fs.mkdir(destination);
await fs.mkdir(path.join(destination, 'objects'));
const key = config.supabaseServiceRoleKey;
const headers = { apikey: key, ...(!key.startsWith('sb_secret_') ? { Authorization: `Bearer ${key}` } : {}) };
const initial = await listStorageTreeFiles(config, '');
/** @type {Array<{storagePath: string, id: string, updatedAt: string, etag: string, expectedSize: number, storageMetadata: object, file?: string, sha256?: string, bytes?: number, contentType?: string, responseCacheControl?: string}>} */
const entries = initial.map((item) => ({ storagePath: item.storagePath, id: item.id, updatedAt: item.updated_at, etag: item.metadata?.eTag ?? null, expectedSize: item.metadata?.size ?? null, storageMetadata: item.metadata ?? null }));
const manifest = { version: 1, status: 'incomplete', createdAt: new Date().toISOString(), bucket: config.supabaseBucket, endpoint: new URL(config.supabaseUrl).origin, scope: 'Complete configured bucket, including non-image objects', objects: entries };
const manifestPath = path.join(destination, 'manifest.json');
const save = async () => fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2), { mode: 0o600 });
await save();
let next = 0;
let completed = 0;
const errors = [];
await Promise.all(Array.from({ length: 6 }, async () => {
  while (next < entries.length) {
    const entry = entries[next++];
    const url = `${config.supabaseUrl}/storage/v1/object/authenticated/${encodeURIComponent(config.supabaseBucket)}/${entry.storagePath.split('/').map(encodeURIComponent).join('/')}`;
    let lastError;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await fetch(url, { headers, redirect: 'error', signal: AbortSignal.timeout(30000) });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const bytes = Buffer.from(await response.arrayBuffer());
        if (entry.expectedSize != null && bytes.length !== Number(entry.expectedSize)) throw new Error('Object size changed while reading');
        entry.file = `objects/${sha256(entry.storagePath)}.bin`;
        entry.sha256 = sha256(bytes);
        entry.bytes = bytes.length;
        entry.contentType = response.headers.get('content-type');
        entry.responseCacheControl = response.headers.get('cache-control');
        await fs.writeFile(path.join(destination, entry.file), bytes, { mode: 0o600 });
        lastError = null;
        break;
      } catch (error) { lastError = error; }
    }
    if (lastError) errors.push({ storagePath: entry.storagePath, error: lastError.message });
    completed++;
    if (completed % 100 === 0) console.log(JSON.stringify({ stage: 'download', completed, total: entries.length, errors: errors.length }));
  }
}));
manifest.errors = errors;
if (errors.length) { await save(); throw new Error(`Backup incomplete: ${errors.length} objects could not be downloaded`); }
for (const entry of entries) {
  const bytes = await fs.readFile(path.join(destination, entry.file));
  if (sha256(bytes) !== entry.sha256) throw new Error(`Backup checksum mismatch: ${entry.storagePath}`);
}
const changes = inventoryChanges(initial, await listStorageTreeFiles(config, ''));
if (changes.length) { manifest.changedDuringBackup = changes; await save(); throw new Error(`Storage changed during backup: ${changes.length} objects; do not use as a consistent snapshot`); }
manifest.status = 'verified';
manifest.finishedAt = new Date().toISOString();
manifest.summary = { objects: entries.length, bytes: entries.reduce((sum, item) => sum + item.bytes, 0), errors: 0 };
await save();
console.log(JSON.stringify({ stage: 'verified', destination, ...manifest.summary }));
