
export const ALLOWED_COLLECTIONS = Object.freeze(["users", "characters", "scores"]);

function clean(value, fallback = "") { return String(value ?? fallback).trim(); }
function int(value, fallback, min, max) {
  const parsed = Number.parseInt(String(value ?? ""), 10);
  return Number.isFinite(parsed) ? Math.max(min, Math.min(max, parsed)) : fallback;
}

export function getConfig(env = process.env) {
  return {
    nodeEnv: clean(env.NODE_ENV, "development") || "development",
    port: int(env.PORT, 8787, 1, 65535),
    mongodbUri: clean(env.MONGODB_URI),
    databaseName: clean(env.MONGODB_DB, "GachaCounter") || "GachaCounter",
    sessionSecret: clean(env.SESSION_SECRET),
    sessionTtlSeconds: int(env.SESSION_TTL_SECONDS, 28_800, 300, 604_800),
    requestBodyLimit: clean(env.REQUEST_BODY_LIMIT, "2mb"),
    supabaseUrl: clean(env.VITE_SUPABASE_URL).replace(/\/+$/, ""),
    supabaseBucket: clean(env.VITE_SUPABASE_BUCKET, "GachaCounter"),
    assetBaseUrl: clean(env.VITE_ASSET_BASE_URL).replace(/\/+$/, ""),
    supabaseServiceRoleKey: clean(env.SUPABASE_SERVICE_ROLE_KEY),
  };
}

/** @param {Pick<ReturnType<typeof getConfig>, "mongodbUri" | "sessionSecret">} [config] */
export function assertConfig(config = getConfig()) {
  if (!config.mongodbUri) throw new Error("Missing MONGODB_URI environment variable.");
  if (config.sessionSecret.length < 32) throw new Error("SESSION_SECRET must contain at least 32 characters.");
}
