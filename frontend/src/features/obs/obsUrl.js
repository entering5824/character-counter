function boolParam(value, fallback = true) {
  if (value == null) return fallback ? "1" : "0";
  return value === true || value === 1 || value === "1" || value === "true" ? "1" : "0";
}

export function buildObsPath(gameId, scope = {}, options = {}) {
  const params = new URLSearchParams({
    stats: boolParam(options.stats, true),
    engines: boolParam(options.engines, true),
  });

  if (options.animate != null) params.set("animate", options.animate === "light" ? "light" : boolParam(options.animate, false));
  if (["compact", "compact-limited", "compact-columns"].includes(options.layout)) params.set("layout", options.layout);
  if (scope?.owner) params.set("owner", scope.owner);

  return `/obs/${gameId}?${params.toString()}`;
}

export function readObsScope(search) {
  const params = new URLSearchParams(search);
  const owner = String(params.get("owner") || "").trim();
  return owner ? { owner } : null;
}

export function readObsLayout(search) {
  const layout = new URLSearchParams(search).get("layout");
  return {
    compact: layout === "compact" || layout === "compact-limited" || layout === "compact-columns",
    limitedOnly: layout === "compact-limited" || layout === "compact-columns",
    columnar: layout === "compact-columns",
  };
}
