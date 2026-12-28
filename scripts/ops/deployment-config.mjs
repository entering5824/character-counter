import { registrationSpikeThreshold } from "../../backend/src/runtime-settings.mjs";

// Report variable names only. This check never opens a database or contacts a provider.
export function deploymentErrors(env) {
  const errors = [];
  const required = name => {
    if (!env[name]?.trim()) errors.push("Missing " + name);
  };
  required("MONGODB_URI");
  try { registrationSpikeThreshold(env.REGISTRATION_SPIKE_THRESHOLD); }
  catch { errors.push("Invalid REGISTRATION_SPIKE_THRESHOLD"); }
  if ((env.SESSION_SECRET?.trim().length ?? 0) < 32) errors.push("Invalid SESSION_SECRET");
  for (const key of ["REBUILD_MONGODB_URI", "REBUILD_MONGODB_DB", "REBUILD_SESSION_SECRET", "REBUILD_PORT", "LOCAL_PREVIEW"]) {
    if (env[key] && !(key === "LOCAL_PREVIEW" && env[key] === "0")) errors.push("Unexpected deployment override " + key);
  }
  for (const key of ["REGISTRATION_ENABLED", "PUBLIC_MEASUREMENTS"]) {
    if (env[key] && !["0", "1"].includes(env[key])) errors.push("Invalid " + key);
  }
  const ttl = Number(env.SESSION_TTL_SECONDS || 28800);
  if (!Number.isInteger(ttl) || ttl < 300 || ttl > 604800) errors.push("Invalid SESSION_TTL_SECONDS");
  const drain = Number(env.SHUTDOWN_TIMEOUT_MS || 25000);
  if (!Number.isInteger(drain) || drain < 1000 || drain > 120000) errors.push("Invalid SHUTDOWN_TIMEOUT_MS");
  if (!["verify", "ensure"].includes(env.RUNTIME_INDEX_MODE || "verify")) errors.push("Invalid RUNTIME_INDEX_MODE");
  if (env.REGISTRATION_ENABLED === "1" || env.TURNSTILE_SECRET_KEY || env.TURNSTILE_HOSTNAMES || env.VITE_TURNSTILE_SITE_KEY) {
    required("VITE_TURNSTILE_SITE_KEY");
    required("TURNSTILE_SECRET_KEY");
    required("TURNSTILE_HOSTNAMES");
    const hosts = env.TURNSTILE_HOSTNAMES?.split(",").map(host => host.trim()) ?? [];
    if (hosts.some(host => !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*$/.test(host))) {
      errors.push("Invalid TURNSTILE_HOSTNAMES");
    }
  }
  if (env.ASSET_CUTOVER) {
    required("SUPABASE_URL");
    required("SUPABASE_SECRET_KEY");
    if (env.ASSET_CUTOVER !== env.SUPABASE_BUCKET) errors.push("ASSET_CUTOVER must match SUPABASE_BUCKET");
  }
  return errors;
}
