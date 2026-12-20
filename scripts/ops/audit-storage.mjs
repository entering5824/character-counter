import 'dotenv/config';
import { MongoClient } from 'mongodb';
import { getConfig } from './config.mjs';
import { listStorageTreeFiles } from '../../backend/src/modules/assets/storage-list.mjs';

const config = getConfig();
if (!config.mongodbUri || !config.supabaseUrl || !config.supabaseServiceRoleKey) throw new Error('MongoDB and Supabase configuration are required');
const client = new MongoClient(config.mongodbUri, { serverSelectionTimeoutMS: 15000 });
const auth = { apikey: config.supabaseServiceRoleKey, ...(!config.supabaseServiceRoleKey.startsWith('sb_secret_') ? { Authorization: `Bearer ${config.supabaseServiceRoleKey}` } : {}) };
try {
  await client.connect();
  const docs = await client.db(config.databaseName).collection('characters').find({}, { projection: { game: 1, imagePath: 1, 'signatureWeapon.imagePath': 1 } }).toArray();
  const objects = (await listStorageTreeFiles(config, '')).map(({ storagePath }) => ({
    from: storagePath, characterReferences: 0, manifests: [],
  }));
  const byPath = new Map(objects.map((item) => [item.from, item]));
  const missing = new Set();
  for (const doc of docs) for (const path of [doc.imagePath, doc.signatureWeapon?.imagePath]) {
    if (!path) continue;
    const item = byPath.get(path);
    if (item) item.characterReferences += 1;
    else missing.add(path);
  }
  const manifests = (await listStorageTreeFiles(config, 'manifests')).filter((item) => /\.json$/i.test(item.name));
  const manifestSummary = [];
  function walk(value, seen) {
    if (typeof value === 'string') {
      let candidate = value;
      try {
        const url = new URL(value);
        const marker = `/storage/v1/object/public/${encodeURIComponent(config.supabaseBucket)}/`;
        const index = url.pathname.indexOf(marker);
        if (index >= 0) candidate = decodeURIComponent(url.pathname.slice(index + marker.length));
      } catch { /* Relative object path. */ }
      if (byPath.has(candidate)) seen.add(candidate);
    } else if (Array.isArray(value)) value.forEach((item) => walk(item, seen));
    else if (value && typeof value === 'object') Object.values(value).forEach((item) => walk(item, seen));
  }
  for (const file of manifests) {
    const path = file.storagePath.split('/').map(encodeURIComponent).join('/');
    const response = await fetch(`${config.supabaseUrl}/storage/v1/object/authenticated/${encodeURIComponent(config.supabaseBucket)}/${path}`, { headers: auth, redirect: 'error', signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw new Error(`Cannot read manifest ${file.storagePath}: HTTP ${response.status}`);
    const seen = new Set();
    walk(await response.json(), seen);
    for (const key of seen) byPath.get(key).manifests.push(file.storagePath);
    manifestSummary.push({ path: file.storagePath, referencedImages: seen.size });
  }
  console.log(JSON.stringify({
    bucket: config.supabaseBucket, objects: objects.length, documents: docs.length,
    referenced: objects.filter(item => item.characterReferences).length,
    manifests: manifestSummary, missingReferences: [...missing],
  }, null, 2));
  if (missing.size) process.exitCode = 1;
} finally { await client.close(); }
