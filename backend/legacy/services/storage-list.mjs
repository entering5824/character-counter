function fail(status, message) { throw Object.assign(new Error(message), { status }); }
async function listStorageEntries(config, prefix) {
  if (!config.supabaseUrl || !config.supabaseServiceRoleKey) fail(503, 'Storage sync requires SUPABASE_SECRET_KEY or SUPABASE_SERVICE_ROLE_KEY');
  const key = config.supabaseServiceRoleKey;
  const output = [];
  for (let offset = 0; ; offset += 1000) {
    const response = await fetch(`${config.supabaseUrl}/storage/v1/object/list/${encodeURIComponent(config.supabaseBucket)}`, {
      method: 'POST', headers: { apikey: key, ...(!key.startsWith('sb_secret_') ? { Authorization: `Bearer ${key}` } : {}), 'content-type': 'application/json' },
      body: JSON.stringify({ prefix, limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } }), signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) fail(502, `Storage returned HTTP ${response.status}`);
    const items = await response.json();
    if (!Array.isArray(items)) fail(502, 'Invalid Storage listing; inventory was not changed');
    output.push(...items.filter((x) => x?.name).map((x) => ({ ...x, storagePath: prefix ? `${prefix}/${x.name}` : x.name })));
    if (items.length < 1000) return output;
  }
}

export async function listStorageFiles(config, prefix) {
  return (await listStorageEntries(config, prefix)).filter((item) => item.id);
}

export async function listStorageTreeFiles(config, prefix) {
  const files = [];
  const pending = [prefix];
  while (pending.length) {
    const entries = await listStorageEntries(config, pending.pop());
    for (const entry of entries) {
      if (entry.id) files.push(entry);
      else pending.push(entry.storagePath);
    }
  }
  return files;
}

export async function listStorageObjects(config, prefix) {
  return (await listStorageFiles(config, prefix)).filter((x) => /\.(avif|gif|jpe?g|png|webp)$/i.test(x.name));
}

export async function findManifestReferences(config, storagePath) {
  const manifests = (await listStorageTreeFiles(config, 'manifests')).filter((item) => /\.json$/i.test(item.name));
  const key = config.supabaseServiceRoleKey;
  const headers = { apikey: key, ...(!key.startsWith('sb_secret_') ? { Authorization: `Bearer ${key}` } : {}) };
  const references = [];
  function matches(value) {
    if (typeof value === 'string') {
      if (value === storagePath) return true;
      try {
        const url = new URL(value);
        const marker = `/storage/v1/object/public/${encodeURIComponent(config.supabaseBucket)}/`;
        const index = url.pathname.indexOf(marker);
        return index >= 0 && decodeURIComponent(url.pathname.slice(index + marker.length)) === storagePath;
      } catch { return false; }
    }
    if (Array.isArray(value)) return value.some(matches);
    if (value && typeof value === 'object') return Object.values(value).some(matches);
    return false;
  }
  for (const item of manifests) {
    const path = item.storagePath.split('/').map(encodeURIComponent).join('/');
    const response = await fetch(`${config.supabaseUrl}/storage/v1/object/authenticated/${encodeURIComponent(config.supabaseBucket)}/${path}`, { headers, signal: AbortSignal.timeout(20000) });
    if (!response.ok) fail(502, 'Không thể kiểm tra manifest; chưa xóa ảnh.');
    let data;
    try { data = await response.json(); } catch { fail(502, 'Manifest không hợp lệ; chưa xóa ảnh.'); }
    if (matches(data)) references.push(item.storagePath);
  }
  return references;
}

