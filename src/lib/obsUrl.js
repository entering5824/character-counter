function boolParam(value, fallback = true) {
  if (value == null) return fallback ? "1" : "0";
  return value === true || value === 1 || value === "1" || value === "true" ? "1" : "0";
}

export function buildObsPath(gameId, scope = {}, options = {}) {
  const params = new URLSearchParams({
    mode: options.mode || "wide",
    scale: String(options.scale ?? 1),
    stats: boolParam(options.stats, true),
    engines: boolParam(options.engines, true),
  });

  if (options.gap != null && options.gap !== "") params.set("gap", String(options.gap));
  if (options.animate != null) params.set("animate", boolParam(options.animate, false));
  if (options.theme) params.set("theme", String(options.theme));
  if (options.title) params.set("title", String(options.title));
  if (options.credit != null) params.set("credit", String(options.credit));
  if (scope.owner) params.set("owner", scope.owner);

  return `/obs/${gameId}?${params.toString()}`;
}

export function readObsScope(search) {
  const params = new URLSearchParams(search);
  const owner = String(params.get("owner") || "").trim();
  return owner ? { owner } : null;
}
