import 'dotenv/config';
import dns from 'node:dns';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { BSON, MongoClient } from 'mongodb';
import { backupCollections, getConfig } from '../ops/config.mjs';
import { requireCollections, requireAvailableObjects } from './lib/backup-validation.mjs';

const hash = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');
const destination = path.resolve(process.argv[2] || `.backups.local/${new Date().toISOString().replace(/[:.]/g, '-')}`);
if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required');
if (dns.getServers().every((x) => ['127.0.0.1', '::1'].includes(x))) dns.setServers(['8.8.8.8', '1.1.1.1']);
await fs.mkdir(destination, { recursive: true, mode: 0o700 });
const manifestFile = path.join(destination, 'manifest.json');
let manifest;
try { manifest = JSON.parse(await fs.readFile(manifestFile, 'utf8')); } catch (error) { if (error.code !== 'ENOENT') throw error; }
const saveManifest = () => fs.writeFile(manifestFile, JSON.stringify(manifest, null, 2), { mode: 0o600 });
const client = new MongoClient(process.env.MONGODB_URI, { maxPoolSize: 2, serverSelectionTimeoutMS: 15000, appName: 'character-counter-backup' });
try {
  await client.connect();
  const db = client.db(getConfig().databaseName);
  const allMetadata = await db.listCollections({}, { nameOnly: false }).toArray();
  const backupNames = backupCollections(allMetadata.map(item => item.name));
  if (!manifest) {
    const metadata = allMetadata.filter(({ name }) => backupNames.includes(name));
    requireCollections(metadata.map((item) => item.name), backupNames);
    const documents = {};
    const session = client.startSession();
    try {
      await session.withTransaction(async () => {
        for (const { name } of metadata) documents[name] = await db.collection(name).find({}, { session }).toArray();
      }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } });
    } finally { await session.endSession(); }
    if (!backupNames.includes("pull_events") && documents.scores.some(score => score.history?.source === "pull_events")) {
      throw new Error("Cannot back up scores without their event log");
    }
    manifest = { version: 1, database: db.databaseName, createdAt: new Date().toISOString(), consistentSnapshot: true, collections: [], objects: [], storageScope: 'All object paths referenced by this MongoDB snapshot; not a complete bucket listing.' };
    const paths = new Set();
    const publicPrefix = '/storage/v1/object/public/';
    const addUrl = (value) => {
      if (!value) return;
      try { const u = new URL(value); const object = u.pathname.split(publicPrefix)[1]; if (object) paths.add(decodeURIComponent(object.split('/').slice(1).join('/'))); } catch { /* Non-URL is not an object reference. */ }
    };
    for (const { name, options } of metadata) {
      const docs = documents[name];
      const file = `${name}.ejson`;
      const bytes = Buffer.from(BSON.EJSON.stringify(docs, { relaxed: false }));
      await fs.writeFile(path.join(destination, file), bytes, { mode: 0o600 });
      const indexes = await db.collection(name).listIndexes().toArray();
      manifest.collections.push({ name, file, count: docs.length, sha256: hash(bytes), options, indexes });
      for (const doc of docs) {
        for (const p of [doc.imagePath, doc.signatureWeapon?.imagePath]) if (p) paths.add(p);
        for (const u of [doc.image, doc.characterImageUrl, doc.equipment?.image, doc.equipment?.equipmentImageUrl]) addUrl(u);
      }
    }
    manifest.objects = [...paths].sort().map((storagePath) => ({ storagePath }));
    await saveManifest();
  }
  if (manifest.database !== db.databaseName || manifest.collections.some(({ name }) => !backupNames.includes(name)) || backupNames.some((name) => !manifest.collections.some((entry) => entry.name === name))) throw new Error('Backup manifest does not match the configured database');
  // Verify the complete MongoDB backup before downloading or changing anything.
  for (const entry of manifest.collections) {
    const bytes = await fs.readFile(path.join(destination, entry.file));
    if (hash(bytes) !== entry.sha256 || BSON.EJSON.parse(bytes.toString(), { relaxed: false }).length !== entry.count) throw new Error(`Backup verification failed: ${entry.name}`);
  }
  console.log(JSON.stringify({ stage: 'mongo-verified', collections: manifest.collections.length, documents: manifest.collections.reduce((n, x) => n + x.count, 0), destination }));
  const { supabaseUrl, supabaseBucket, supabaseServiceRoleKey: key } = getConfig();
  if (!supabaseUrl || !key) throw new Error('Storage credentials required');
  const base = supabaseUrl + '/storage/v1/object/authenticated/' + encodeURIComponent(supabaseBucket);
  const headers = { apikey: key, ...(!key.startsWith('sb_secret_') ? { Authorization: 'Bearer ' + key } : {}) };
  let next = 0, completed = 0;
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (next < manifest.objects.length) {
      const entry = manifest.objects[next++];
      const relative = `objects/${hash(entry.storagePath)}.bin`;
      const target = path.join(destination, relative);
      if (entry.sha256) {
        try { if (hash(await fs.readFile(target)) === entry.sha256) { completed++; continue; } } catch { /* Download a missing/corrupt local file again. */ }
      }
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          if (entry.storagePath.split('/').some(p => !p || p === '.' || p === '..')) throw new Error('Invalid object path');
          const response = await fetch(`${base}/${entry.storagePath.split('/').map(encodeURIComponent).join('/')}`, { headers, redirect: "error", signal: AbortSignal.timeout(20000) });
          entry.http = response.status;
          if (!response.ok) { entry.error = 'Object not readable'; break; }
          const bytes = Buffer.from(await response.arrayBuffer());
          await fs.mkdir(path.dirname(target), { recursive: true, mode: 0o700 });
          await fs.writeFile(target, bytes, { mode: 0o600 });
          Object.assign(entry, { file: relative, bytes: bytes.length, sha256: hash(bytes), contentType: response.headers.get('content-type'), etag: response.headers.get('etag'), cacheControl: response.headers.get('cache-control') });
          delete entry.error;
          break;
        } catch (error) { entry.error = error.name; }
      }
      completed++;
      if (completed % 50 === 0) { console.log(JSON.stringify({ stage: 'storage', completed, total: manifest.objects.length })); await saveManifest(); }
    }
  }));
  for (const entry of manifest.objects.filter((x) => x.file)) if (hash(await fs.readFile(path.join(destination, entry.file))) !== entry.sha256) throw new Error('Storage backup checksum mismatch');
  manifest.finishedAt = new Date().toISOString();
  manifest.summary = { collections: manifest.collections.length, documents: manifest.collections.reduce((n, x) => n + x.count, 0), referencedObjects: manifest.objects.length, downloaded: manifest.objects.filter((x) => x.file).length, bytes: manifest.objects.reduce((n, x) => n + (x.bytes || 0), 0), zeroByte: manifest.objects.filter((x) => x.file && x.bytes === 0).length, unavailable: manifest.objects.filter((x) => !x.file).length };
  if (manifest.summary.unavailable) {
    await saveManifest();
    requireAvailableObjects(manifest.objects);
  }
  await saveManifest();
  console.log(JSON.stringify({ stage: 'backup-verified', destination, ...manifest.summary }));
} catch (error) { console.error(JSON.stringify({ error: error.name, code: error.code, message: 'Backup failed; no remote data was changed.' })); process.exitCode = 1; }
finally { await client.close(); }
