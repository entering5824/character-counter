export const bucket = "gachaCharacterCounter";
export const games = ["gi", "hsr", "zzz", "ww"];
export function targetConfig(env = process.env) {
  const configured = env.SUPABASE_BUCKET?.trim() || bucket;
  if (configured !== bucket) throw new Error("Unexpected SUPABASE_BUCKET");
  const url = (env.SUPABASE_URL || "").replace(/\/+$/, "");
  if (url && new URL(url).protocol !== "https:") throw new Error("Invalid Storage endpoint");
  return { url, bucket: configured, key: env.SUPABASE_SECRET_KEY, assetBaseUrl: url + "/storage/v1/object/public/" + encodeURIComponent(configured) };
}

// Public reads are independent of the flag that enables Storage writes.
export function catalogSource(target, fallback, env = process.env) {
  if (!target.url || !env.SUPABASE_BUCKET?.trim()) return fallback;
  return { base: target.assetBaseUrl, fallback };
}

export function attachWeaponLookup(source, inventory) {
  let nextRefresh = 0;
  let pending;
  source.refreshWeapons = async game => {
    if (game !== "gi" || Date.now() < nextRefresh) return;
    pending ??= inventory.scan(game, { checkManifests: false }).then(({ assets }) => {
      const paths = new Map();
      for (const asset of assets) {
        if (!asset.ready || asset.kind !== "weapon") continue;
        const slug = asset.storagePath.split("/").pop().replace(/\.[^.]+$/, "");
        // The canonical equipment directory is listed first.
        if (!paths.has(slug)) paths.set(slug, asset.storagePath);
      }
      source.giWeapons = paths;
    }).catch(() => {
      // Keep the last valid inventory during a temporary Storage failure.
    }).finally(() => {
      nextRefresh = Date.now() + 60000;
      pending = undefined;
    });
    await pending;
  };
}
export function objectPath(game, kind, slug, extension) {
  if (!games.includes(game) || !["character", "weapon"].includes(kind) || typeof slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || !/^(png|webp|avif|gif|jpe?g)$/.test(extension)) throw Object.assign(new Error("Invalid asset path"), { status: 400 });
  return [game, kind === "character" ? "characters" : "equipment", slug + "." + extension].join("/");
}
