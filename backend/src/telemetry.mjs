import { safeEvent } from "../../shared/telemetry.js";

let client;
export async function initTelemetry(dsn = process.env.SENTRY_DSN) {
  if (!dsn || client) return;
  try {
    const sdk = await import("@sentry/node");
    client = sdk.init({
      dsn, defaultIntegrations: false, sendClientReports: false,
      beforeSend: event => safeEvent(event, "api"),
    });
  } catch {
    console.warn("telemetry_unavailable");
  }
}

export function reportServerError(error) {
  client?.captureException(error);
}

export async function flushTelemetry() {
  await client?.flush(2000);
}
