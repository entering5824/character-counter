const DEFAULT_COLLECTIONS = Object.freeze({
  main: "game_states",
  count: "counter_summaries",
  users: "users",
  links: "character_equipment_links",
  events: "analytics_events",
  obsPresets: "obs_presets",
  obsMarketplace: "obs_preset_marketplace",
  streamSessions: "stream_sessions",
  migrations: "schema_migrations",
});

function clean(value, fallback = "") {
  return String(value ?? fallback).trim();
}

function parsePositiveInteger(value, fallback, min = 1, max = 1_000_000) {
  const numeric = Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.max(min, Math.min(max, numeric));
}

export function parseBoolean(value, fallback = false) {
  const raw = clean(value).toLowerCase();
  if (["1", "true", "yes", "on"].includes(raw)) return true;
  if (["0", "false", "no", "off"].includes(raw)) return false;
  return fallback;
}

function parseCsv(value, fallback = []) {
  const raw = clean(value);
  if (!raw) return fallback;
  return raw.split(",").map((item) => item.trim()).filter(Boolean);
}

function normalizeCorsOrigins(value, nodeEnv) {
  const origins = parseCsv(value, nodeEnv === "production" ? [] : ["*"]);
  return origins.length > 0 ? origins : [];
}

export function getServerConfig(env = process.env) {
  const nodeEnv = clean(env.NODE_ENV, "development") || "development";
  return {
    nodeEnv,
    isProduction: nodeEnv === "production",
    port: parsePositiveInteger(env.PORT, 8787, 1, 65_535),
    mongodbUri: clean(env.MONGODB_URI),
    mongodbDb: clean(env.MONGODB_DB, "gacha_counter_madeByEntering"),
    sessionSecret: clean(env.SESSION_SECRET || env.JWT_SECRET),
    sessionTtlSeconds: parsePositiveInteger(env.SESSION_TTL_SECONDS, 7 * 24 * 60 * 60, 60, 60 * 60 * 24 * 30),
    corsOrigins: normalizeCorsOrigins(env.CORS_ORIGIN || env.CORS_ORIGINS, nodeEnv),
    trustProxy: parseBoolean(env.TRUST_PROXY, nodeEnv === "production"),
    requestBodyLimit: clean(env.REQUEST_BODY_LIMIT, "2mb") || "2mb",
    sentryDsn: clean(env.SENTRY_DSN),
    requireSentry: parseBoolean(env.REQUIRE_SENTRY, false),
    rateLimits: {
      publicStats: parsePositiveInteger(env.RATE_LIMIT_PUBLIC_STATS, 30, 1, 10_000),
      auth: parsePositiveInteger(env.RATE_LIMIT_AUTH, 20, 1, 10_000),
      write: parsePositiveInteger(env.RATE_LIMIT_WRITE, 240, 1, 100_000),
    },
    collections: {
      main: clean(env.MAIN_COLLECTION, DEFAULT_COLLECTIONS.main),
      count: clean(env.COUNT_COLLECTION, DEFAULT_COLLECTIONS.count),
      users: clean(env.USERS_COLLECTION, DEFAULT_COLLECTIONS.users),
      links: clean(env.LINK_COLLECTION, DEFAULT_COLLECTIONS.links),
      events: clean(env.EVENTS_COLLECTION, DEFAULT_COLLECTIONS.events),
      obsPresets: clean(env.OBS_PRESETS_COLLECTION, DEFAULT_COLLECTIONS.obsPresets),
      obsMarketplace: clean(env.OBS_MARKETPLACE_COLLECTION, DEFAULT_COLLECTIONS.obsMarketplace),
      streamSessions: clean(env.STREAM_SESSIONS_COLLECTION, DEFAULT_COLLECTIONS.streamSessions),
      migrations: clean(env.MIGRATIONS_COLLECTION, DEFAULT_COLLECTIONS.migrations),
    },
  };
}

export function getProductionReadinessIssues(config = getServerConfig()) {
  const issues = [];
  if (!config.mongodbUri) issues.push("MONGODB_URI is required.");
  if (config.isProduction) {
    if (config.requireSentry && !config.sentryDsn) issues.push("SENTRY_DSN is required when REQUIRE_SENTRY=true.");
    if (!config.sessionSecret) issues.push("SESSION_SECRET is required in production.");
    if (config.sessionSecret && config.sessionSecret.length < 32) issues.push("SESSION_SECRET must be at least 32 characters in production.");
    if (config.corsOrigins.length === 0 || config.corsOrigins.includes("*")) {
      issues.push("CORS_ORIGIN or CORS_ORIGINS must be explicitly set in production.");
    }
  }
  return issues;
}

export function assertProductionReadiness(config = getServerConfig()) {
  const issues = getProductionReadinessIssues(config);
  if (issues.length > 0) {
    throw new Error(`Production readiness check failed: ${issues.join(" ")}`);
  }
}

export function createCorsOptions(config = getServerConfig()) {
  if (config.corsOrigins.includes("*")) return {};
  const allowedOrigins = new Set(config.corsOrigins);
  return {
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error("CORS origin blocked"));
    },
  };
}
