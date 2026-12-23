import { safeEvent } from "../../../../shared/telemetry.js";

let client;
export function initClientSentry() {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn || client) return;
  client = import("@sentry/browser").then(({ BrowserClient, defaultStackParser, makeFetchTransport }) => new BrowserClient({
    dsn, integrations: [], sendClientReports: false,
    stackParser: defaultStackParser, transport: makeFetchTransport,
    beforeSend: (event, hint) => safeEvent(event, hint.data?.runtime, {
      path: hint.data?.path, source: hint.data?.source, commit: import.meta.env.VITE_RENDER_COMMIT,
    }),
  })).catch(() => undefined);
  window.addEventListener("error", event => {
    if (event.error) captureClientException(event.error, "window");
  });
  window.addEventListener("unhandledrejection", event => captureClientException(event.reason, "rejection"));
}

export function captureClientException(error, source = "boundary") {
  if (client && error instanceof Error) {
    const path = window.location.pathname;
    const runtime = path.startsWith("/obs/") ? "obs" : "web";
    void client.then(sdk => sdk?.captureException(error, { data: { path, runtime, source } })).catch(() => {});
  }
}
