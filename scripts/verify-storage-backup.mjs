import fs from 'node:fs/promises';
import path from 'node:path';
import { sha256 } from './lib/storage-backup.mjs';

if (!process.argv[2]) throw new Error('Provide a storage backup directory');
const directory = path.resolve(process.argv[2]);
const manifest = JSON.parse(await fs.readFile(path.join(directory, 'manifest.json'), 'utf8'));
if (manifest.version !== 1 || manifest.status !== 'verified' || !Array.isArray(manifest.objects) || manifest.errors?.length || manifest.changedDuringBackup?.length) throw new Error('Backup is incomplete or has an invalid manifest');
const seen = new Set();
let bytes = 0;
for (const entry of manifest.objects) {
  if (typeof entry.storagePath !== 'string' || seen.has(entry.storagePath) || entry.file !== `objects/${sha256(entry.storagePath)}.bin`) throw new Error('Invalid or duplicate backup object');
  seen.add(entry.storagePath);
  const content = await fs.readFile(path.join(directory, entry.file));
  if (content.length !== entry.bytes || sha256(content) !== entry.sha256) throw new Error(`Checksum mismatch: ${entry.storagePath}`);
  bytes += content.length;
}
if (manifest.summary?.objects !== seen.size || manifest.summary?.bytes !== bytes) throw new Error('Backup summary does not match contents');
console.log(JSON.stringify({ status: 'verified', directory, bucket: manifest.bucket, objects: seen.size, bytes }));
