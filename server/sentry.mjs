import * as Sentry from "@sentry/node";

let enabled = false;

function cleanText(value, maxLength = 240) {
  return String(value ?? "").trim().slice(0, maxLength);
}

export function initSentry(config = {}) {
  const dsn = cleanText(process.env.SENTRY_DSN);
  if (!dsn) return { enabled: false };
  Sentry.init({
    dsn,
    environment: cleanText(process.env.SENTRY_ENVIRONMENT || config.nodeEnv || process.env.NODE_ENV || "development", 80),
    release: cleanText(process.env.SENTRY_RELEASE || process.env.RENDER_GIT_COMMIT || process.env.npm_package_version, 120),
    tracesSampleRate: Number.parseFloat(String(process.env.SENTRY_TRACES_SAMPLE_RATE ?? "0.05")) || 0,
    sendDefaultPii: false,
    beforeSend(event) {
      if (event.request?.headers) {
        delete event.request.headers.authorization;
        delete event.request.headers.cookie;
      }
      return event;
    },
  });
  enabled = true;
  return { enabled: true };
}

export function captureException(error, context = {}) {
  if (!enabled) return;
  Sentry.withScope((scope) => {
    for (const [key, value] of Object.entries(context || {})) {
      scope.setContext(key, typeof value === "object" ? value : { value });
    }
    Sentry.captureException(error);
  });
}

export async function flushSentry(timeoutMs = 1500) {
  if (!enabled) return true;
  return Sentry.flush(timeoutMs);
}
