const BROKEN_ASSET_KEY = "cc:brokenAssets:v1";
const memoryFailures = new Set();

function readBrokenAssets() {
  try {
    const raw = sessionStorage.getItem(BROKEN_ASSET_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? new Set(parsed) : new Set();
  } catch {
    return new Set();
  }
}

function writeBrokenAssets(set) {
  try {
    sessionStorage.setItem(BROKEN_ASSET_KEY, JSON.stringify(Array.from(set).slice(-500)));
  } catch {
    // Storage may be unavailable in OBS/browser privacy mode. Runtime fallback still works.
  }
}

function encodeSvg(svg) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function createAssetFallback(label = "?") {
  const clean = String(label || "?").trim().slice(0, 2).toUpperCase() || "?";
  return encodeSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160" role="img" aria-label="missing asset"><defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#171522"/><stop offset="1" stop-color="#312e81"/></linearGradient></defs><rect width="160" height="160" rx="34" fill="url(#g)"/><path d="M28 118 63 74l24 28 16-20 29 36H28Z" fill="#a78bfa" opacity=".35"/><circle cx="105" cy="53" r="14" fill="#38bdf8" opacity=".42"/><text x="80" y="88" text-anchor="middle" font-family="Inter,Segoe UI,Arial" font-size="34" font-weight="900" fill="#f8fafc">${clean}</text></svg>`);
}

export const ASSET_FALLBACK = createAssetFallback("CC");

export function isKnownBrokenAsset(src) {
  if (!src) return true;
  if (memoryFailures.has(src)) return true;
  return readBrokenAssets().has(src);
}

export function markBrokenAsset(src) {
  if (!src) return;
  memoryFailures.add(src);
  const current = readBrokenAssets();
  current.add(src);
  writeBrokenAssets(current);
}

export function getCachedAssetUrl(src, fallbackLabel) {
  if (!src || isKnownBrokenAsset(src)) return createAssetFallback(fallbackLabel);
  return src;
}

export function handleImageFallback(event) {
  const img = event.currentTarget;
  if (img.dataset.fallbackApplied === "1") return;
  markBrokenAsset(img.dataset.originalSrc || img.currentSrc || img.src);
  img.dataset.fallbackApplied = "1";
  img.dataset.assetState = "fallback";
  img.src = createAssetFallback(img.alt || img.dataset.fallbackLabel || "CC");
}

export function handleImageLoad(event) {
  event.currentTarget.dataset.assetState = "loaded";
}
