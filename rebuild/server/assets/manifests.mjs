const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };

export function createManifestReferenceScanner({ url, bucket, key, fetcher = fetch }) {
  async function entries(prefix) {
    const output = [];
    for (let offset = 0; ; offset += 1000) {
      const response = await fetcher(`${url.replace(/\/+$/, "")}/storage/v1/object/list/${encodeURIComponent(bucket)}`, {
        method: "POST", headers: { apikey: key, ...(!key.startsWith("sb_secret_") ? { Authorization: `Bearer ${key}` } : {}), "content-type": "application/json" },
        body: JSON.stringify({ prefix, limit: 1000, offset, sortBy: { column: "name", order: "asc" } }), signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) fail(502, "could not inspect Storage manifests; asset was not deleted");
      let page;
      try { page = await response.json(); } catch { fail(502, "invalid Storage manifest listing; asset was not deleted"); }
      if (!Array.isArray(page)) fail(502, "invalid Storage manifest listing; asset was not deleted");
      output.push(...page.filter((item) => typeof item?.name === "string").map((item) => ({ ...item, path: `${prefix}/${item.name}` })));
      if (page.length < 1000) return output;
      if (offset >= 99000) fail(502, "Storage manifest listing exceeds limit");
    }
  }
  async function files(prefix) {
    const found = [];
    const pending = [prefix];
    while (pending.length) {
      for (const item of await entries(pending.pop())) {
        if (item.id) found.push(item);
        else pending.push(item.path);
      }
    }
    return found;
  }
  function matches(value, target) {
    if (typeof value === "string") {
      if (value === target) return true;
      try {
        const parsed = new URL(value);
        const marker = `/storage/v1/object/public/${encodeURIComponent(bucket)}/`;
        const index = parsed.pathname.indexOf(marker);
        return index >= 0 && decodeURIComponent(parsed.pathname.slice(index + marker.length)) === target;
      } catch { return false; }
    }
    if (Array.isArray(value)) return value.some((item) => matches(item, target));
    if (value && typeof value === "object") return Object.values(value).some((item) => matches(item, target));
    return false;
  }
  return async function findReferences(storagePath) {
    if (!url || !bucket || !key) fail(503, "Storage is not configured");
    const manifests = (await files("manifests")).filter((item) => /\.json$/i.test(item.name));
    const headers = { apikey: key, ...(!key.startsWith("sb_secret_") ? { Authorization: `Bearer ${key}` } : {}) };
    const references = [];
    for (const manifest of manifests) {
      const path = manifest.path.split("/").map(encodeURIComponent).join("/");
      const response = await fetcher(`${url.replace(/\/+$/, "")}/storage/v1/object/authenticated/${encodeURIComponent(bucket)}/${path}`, { headers, signal: AbortSignal.timeout(20000) });
      if (!response.ok) fail(502, "could not read a Storage manifest; asset was not deleted");
      let data;
      try { data = await response.json(); } catch { fail(502, "invalid Storage manifest; asset was not deleted"); }
      if (matches(data, storagePath)) references.push(manifest.path);
    }
    return references;
  };
}
