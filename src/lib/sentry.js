const DSN = import.meta.env.VITE_SENTRY_DSN || "";
let sentryPromise = null;
let initialized = false;

function loadSentry() {
  if (!DSN) return null;
  if (!sentryPromise) sentryPromise = import("@sentry/react");
  return sentryPromise;
}

export function initClientSentry() {
  const pending = loadSentry();
  if (!pending) return { enabled: false };
  pending.then((Sentry) => {
    if (initialized) return;
    Sentry.init({
      dsn: DSN,
      environment: import.meta.env.VITE_SENTRY_ENVIRONMENT || import.meta.env.MODE,
      release: import.meta.env.VITE_SENTRY_RELEASE || import.meta.env.VITE_APP_VERSION,
      tracesSampleRate: Number.parseFloat(import.meta.env.VITE_SENTRY_TRACES_SAMPLE_RATE || "0.03") || 0,
      replaysSessionSampleRate: 0,
      replaysOnErrorSampleRate: 0.1,
      sendDefaultPii: false,
      beforeSend(event) {
        if (event.request?.headers) {
          delete event.request.headers.authorization;
          delete event.request.headers.cookie;
        }
        return event;
      },
    });
    initialized = true;
  }).catch((error) => {
    console.warn("[sentry] client init failed", error);
  });
  return { enabled: true };
}

export function captureClientException(error, context = {}) {
  const pending = loadSentry();
  if (!pending) return;
  pending.then((Sentry) => {
    Sentry.withScope((scope) => {
      for (const [key, value] of Object.entries(context || {})) {
        scope.setContext(key, typeof value === "object" ? value : { value });
      }
      Sentry.captureException(error);
    });
  }).catch(() => {});
}
