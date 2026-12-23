import { safeEvent } from "../../../../shared/telemetry.js";

let client;
export function initClientSentry() {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn || client) return;
  client = import("@sentry/browser").then(({ BrowserClient, defaultStackParser, makeFetchTransport }) => new BrowserClient({
    dsn, integrations: [], sendClientReports: false,
    stackParser: defaultStackParser, transport: makeFetchTransport,
    beforeSend: event => safeEvent(event, window.location.pathname.startsWith("/obs/") ? "obs" : "web"),
  })).catch(() => undefined);
  window.addEventListener("error", event => {
    if (event.error) captureClientException(event.error);
  });
  window.addEventListener("unhandledrejection", event => captureClientException(event.reason));
}

export function captureClientException(error) {
  if (client && error instanceof Error) {
    void client.then(sdk => sdk?.captureException(error)).catch(() => {});
  }
}
