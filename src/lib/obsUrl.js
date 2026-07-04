export function buildObsPath(gameId, scope = {}, options = {}) {
  const params = new URLSearchParams({
    mode: options.mode || "wide",
    scale: String(options.scale ?? 1),
    stats: String(options.stats ?? 1),
    engines: String(options.engines ?? 1),
  });

  if (scope.owner) params.set("owner", scope.owner);
  if (scope.poolId) params.set("pool", scope.poolId);

  return `/obs/${gameId}?${params.toString()}`;
}

export function readObsScope(search) {
  const params = new URLSearchParams(search);
  const owner = String(params.get("owner") || "").trim();
  const poolId = String(params.get("pool") || "").trim();
  return owner ? { owner, poolId: poolId || "default" } : null;
}
