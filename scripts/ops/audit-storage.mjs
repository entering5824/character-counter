import 'dotenv/config';
import { MongoClient } from 'mongodb';
import { getConfig } from '../../backend/legacy/config.mjs';
import { assetPrefix } from '../../backend/legacy/assets.config.mjs';
import { listStorageFiles, listStorageObjects, listStorageTreeFiles } from '../../backend/legacy/services/storage-list.mjs';

// Read-only report. The proposed paths are not created and nothing is moved.
const config = getConfig();
if (!config.mongodbUri || !config.supabaseUrl || !config.supabaseServiceRoleKey) throw new Error('MongoDB and Supabase configuration are required');
const client = new MongoClient(config.mongodbUri, { serverSelectionTimeoutMS: 15000 });
const games = ['gi', 'hsr', 'ww', 'zzz'];
const auth = { apikey: config.supabaseServiceRoleKey, ...(!config.supabaseServiceRoleKey.startsWith('sb_secret_') ? { Authorization: `Bearer ${config.supabaseServiceRoleKey}` } : {}) };
try {
  await client.connect();
  const docs = await client.db(config.databaseName).collection('characters').find({}, { projection: { game: 1, imagePath: 1, 'signatureWeapon.imagePath': 1 } }).toArray();
  const groups = await Promise.all(games.flatMap((game) => ['character', 'weapon'].map(async (kind) => ({ game, kind, files: await listStorageObjects(config, assetPrefix(game, kind)) }))));
  const objects = groups.flatMap(({ game, kind, files }) => files.map((file) => ({ from: file.storagePath, to: `images/${game}/${kind === 'weapon' ? 'weapons' : 'characters'}/${file.name}`, game, kind, size: file.metadata?.size ?? null, characterReferences: 0, manifests: [] })));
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
    const response = await fetch(`${config.supabaseUrl}/storage/v1/object/authenticated/${encodeURIComponent(config.supabaseBucket)}/${path}`, { headers: auth, signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw new Error(`Cannot read manifest ${file.storagePath}: HTTP ${response.status}`);
    const seen = new Set();
    walk(await response.json(), seen);
    for (const key of seen) byPath.get(key).manifests.push(file.storagePath);
    manifestSummary.push({ path: file.storagePath, referencedImages: seen.size });
  }
  const targets = new Set();
  const collisions = [];
  for (const object of objects) { if (targets.has(object.to)) collisions.push(object.to); targets.add(object.to); }
  const destinationLists = await Promise.all(games.flatMap((game) => ['characters', 'weapons'].map((kind) => listStorageFiles(config, `images/${game}/${kind}`))));
  const existingDestinations = destinationLists.flat().map((item) => item.storagePath).filter((path) => targets.has(path));
  console.log(JSON.stringify({ generatedAt: new Date().toISOString(), mode: 'read-only', scope: 'Character and weapon images from the configured bucket; external consumers and other folders are not assessed.', summary: { images: objects.length, referencedByCharacters: objects.filter((item) => item.characterReferences).length, referencedByManifests: objects.filter((item) => item.manifests.length).length, missingReferences: missing.size, proposedTargetCollisions: collisions.length, existingDestinations: existingDestinations.length }, manifests: manifestSummary, missingReferences: [...missing], collisions, existingDestinations, objects }, null, 2));
} finally { await client.close(); }
