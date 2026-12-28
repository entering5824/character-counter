import test from "node:test";
import assert from "node:assert/strict";
import { deploymentErrors } from "../../scripts/ops/deployment-config.mjs";
import { registrationSpikeThreshold } from "../../backend/src/runtime-settings.mjs";

const base = { MONGODB_URI: "mongodb://localhost", SESSION_SECRET: "x".repeat(32) };
const turnstile = {
  VITE_TURNSTILE_SITE_KEY: "fixture-public", TURNSTILE_SECRET_KEY: "fixture-server",
  TURNSTILE_HOSTNAMES: "example.com, staging.example.com",
};

test("deployment and startup agree on the registration spike threshold", () => {
  for (const value of [undefined, "", "1", "50", "200"]) {
    assert.equal(registrationSpikeThreshold(value), Number(value || 50));
    assert.deepEqual(deploymentErrors({ ...base, REGISTRATION_SPIKE_THRESHOLD: value }), []);
  }
  for (const value of ["0", "-1", "1.5", "201", "fixture-private"]) {
    assert.throws(() => registrationSpikeThreshold(value), /Invalid REGISTRATION_SPIKE_THRESHOLD/);
    assert.deepEqual(deploymentErrors({ ...base, REGISTRATION_SPIKE_THRESHOLD: value }), ["Invalid REGISTRATION_SPIKE_THRESHOLD"]);
  }
});

test("deployment preflight handles open registration and login-only verification", () => {
  assert.deepEqual(deploymentErrors(base), []);
  for (const REGISTRATION_ENABLED of ["0", "1"]) {
    const env = { ...base, ...turnstile, REGISTRATION_ENABLED };
    assert.deepEqual(deploymentErrors(env), []);
    for (const key of Object.keys(turnstile)) {
      const errors = deploymentErrors({ ...env, [key]: "" });
      assert.ok(errors.includes("Missing " + key));
      assert.doesNotMatch(errors.join(" "), /fixture-/);
    }
  }
  assert.ok(deploymentErrors({ ...base, REGISTRATION_ENABLED: "1" }).length >= 3);
  for (const host of ["https://example.com", "example.com/a", "example.com:8080", " ", "example.com,"]) {
    assert.ok(deploymentErrors({ ...base, ...turnstile, TURNSTILE_HOSTNAMES: host }).includes("Invalid TURNSTILE_HOSTNAMES"));
  }
});

test("deployment preflight rejects accidental local overrides and inconsistent cutover", () => {
  for (const key of ["REBUILD_MONGODB_URI", "REBUILD_MONGODB_DB", "REBUILD_SESSION_SECRET", "REBUILD_PORT",
    "LOCAL_PREVIEW", "SESSION_TTL_SECONDS", "SHUTDOWN_TIMEOUT_MS", "RUNTIME_INDEX_MODE", "PUBLIC_MEASUREMENTS"]) {
    const errors = deploymentErrors({ ...base, [key]: "fixture-private" });
    assert.ok(errors.some(error => error.includes(key)));
    assert.doesNotMatch(errors.join(" "), /fixture-private/);
  }
  const errors = deploymentErrors({ ...base, ASSET_CUTOVER: "wrong" });
  assert.ok(errors.includes("ASSET_CUTOVER must match SUPABASE_BUCKET"));
  assert.ok(errors.includes("Missing SUPABASE_SECRET_KEY"));
});
