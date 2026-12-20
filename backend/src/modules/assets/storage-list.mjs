function fail(status, message) { throw Object.assign(new Error(message), { status }); }
async function listStorageEntries(config, prefix, fetcher) {
  if (!config.supabaseUrl || !config.supabaseServiceRoleKey) fail(503, 'Storage sync requires SUPABASE_SECRET_KEY');
  const key = config.supabaseServiceRoleKey;
  const output = [];
  for (let offset = 0; ; offset += 1000) {
    const response = await fetcher(`${config.supabaseUrl}/storage/v1/object/list/${encodeURIComponent(config.supabaseBucket)}`, {
      method: 'POST', redirect: 'error', headers: { apikey: key, ...(!key.startsWith('sb_secret_') ? { Authorization: `Bearer ${key}` } : {}), 'content-type': 'application/json' },
      body: JSON.stringify({ prefix, limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } }), signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) fail(502, `Storage returned HTTP ${response.status}`);
    const items = await response.json();
    if (!Array.isArray(items)) fail(502, 'Invalid Storage listing; inventory was not changed');
    output.push(...items.filter((x) => x?.name).map((x) => ({ ...x, storagePath: prefix ? `${prefix}/${x.name}` : x.name })));
    if (items.length < 1000) return output;
  }
}

export async function listStorageTreeFiles(config, prefix, fetcher = fetch) {
  const files = [];
  const pending = [prefix];
  while (pending.length) {
    const entries = await listStorageEntries(config, pending.pop(), fetcher);
    for (const entry of entries) {
      if (entry.id) files.push(entry);
      else pending.push(entry.storagePath);
    }
  }
  return files;
}
