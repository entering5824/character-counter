import { safeEvent } from "../../shared/telemetry.js";

let client;
export async function initTelemetry(dsn = process.env.SENTRY_DSN) {
  if (!dsn || client) return;
  try {
    const sdk = await import("@sentry/node");
    client = sdk.init({
      dsn, defaultIntegrations: false, sendClientReports: false,
      beforeSend: (event, hint) => safeEvent(event, "api", {
        ...hint.data, commit: process.env.RENDER_GIT_COMMIT, source: "express",
      }),
    });
  } catch {
    console.warn("telemetry_unavailable");
  }
}

export function reportServerError(error, request = {}) {
  client?.captureException(error, { data: { ...request, code: error?.code } });
}

export async function flushTelemetry() {
  await client?.flush(2000);
}
