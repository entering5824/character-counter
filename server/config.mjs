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

export function getServerConfig(env = process.env) {
  const nodeEnv = clean(env.NODE_ENV, "development") || "development";
  const isProduction = nodeEnv === "production";
  return {
    nodeEnv,
    isProduction,
    port: parsePositiveInteger(env.PORT, 8787, 1, 65_535),
    mongodbUri: clean(env.MONGODB_URI),
    mongodbDb: clean(env.MONGODB_DB, "gacha_counter_madeByEntering"),
    sessionSecret: clean(env.SESSION_SECRET),
    trustProxy: isProduction,
    requestBodyLimit: "2mb",
    rateLimits: {
      publicStats: 30,
      auth: 20,
      write: 240,
    },
    collections: {
      main: clean(env.MAIN_COLLECTION, DEFAULT_COLLECTIONS.main),
      count: clean(env.COUNT_COLLECTION, DEFAULT_COLLECTIONS.count),
      users: clean(env.USERS_COLLECTION, DEFAULT_COLLECTIONS.users),
      links: clean(env.LINK_COLLECTION, DEFAULT_COLLECTIONS.links),
      events: clean(env.EVENTS_COLLECTION, DEFAULT_COLLECTIONS.events),
      obsPresets: DEFAULT_COLLECTIONS.obsPresets,
      obsMarketplace: DEFAULT_COLLECTIONS.obsMarketplace,
      streamSessions: DEFAULT_COLLECTIONS.streamSessions,
      migrations: DEFAULT_COLLECTIONS.migrations,
    },
  };
}

export function getProductionReadinessIssues(config = getServerConfig()) {
  const issues = [];
  if (!config.mongodbUri) issues.push("MONGODB_URI is required.");
  return issues;
}

export function assertProductionReadiness(config = getServerConfig()) {
  const issues = getProductionReadinessIssues(config);
  if (issues.length > 0) {
    throw new Error(`Production readiness check failed: ${issues.join(" ")}`);
  }
}
