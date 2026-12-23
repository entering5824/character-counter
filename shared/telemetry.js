// Only emit fixed diagnostic labels. Never interpolate exception text or route parameters.
const types = new Set(["TypeError", "RangeError", "SyntaxError", "ReferenceError", "AbortError",
  "TimeoutError", "QuotaExceededError", "ChunkLoadError", "NetworkError", "SecurityError",
  "MongoServerError", "MongoNetworkError", "MongoServerSelectionError", "ZodError", "ApiError"]);
/** @type {[string | number, string][]} */
const codeLabels = [
  ["ECONNRESET", "Connection reset"], ["ECONNREFUSED", "Connection refused"],
  ["ENOTFOUND", "DNS lookup failed"], ["ETIMEDOUT", "Connection timed out"],
  ["ENOENT", "File missing"], ["EACCES", "Access denied"],
  [11000, "Duplicate database key"], [50, "Database operation timed out"],
];
const codes = new Map(codeLabels);
/** @type {[RegExp, string][]} */
const patterns = [
  [/^Cannot read propert(?:y|ies) of null/, "Null property access"],
  [/^Cannot read propert(?:y|ies) of undefined/, "Undefined property access"],
  [/ is not a function$/, "Non-callable value"],
  [/ is not defined$/, "Undefined identifier"],
  [/^Failed to fetch dynamically imported module|^Loading chunk /, "Module download failed"],
  [/^Failed to fetch|^NetworkError when attempting to fetch resource/, "Network request failed"],
  [/^Unexpected (?:token|end of JSON)/, "Invalid input syntax"],
  [/^Maximum call stack size exceeded/, "Call stack overflow"],
  [/^ResizeObserver loop/, "ResizeObserver loop"],
  [/^Minified React error #/, "React rendering error"],
];
const sources = new Set(["boundary", "window", "rejection", "express"]);
const methods = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);
const sections = new Set(["auth", "admin", "account", "characters", "counters", "state", "obs",
  "public", "settings", "login", "register", "showcase", "privacy", "terms", "takedown"]);

function area(path, api) {
  if (typeof path !== "string") return "unknown";
  if (!api && path === "/") return "home";
  const section = path.split(/[/?#]/, 3)[api ? 2 : 1];
  if (!api && section === "u") return "profile";
  return sections.has(section) ? section : "other";
}

function coordinate(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : undefined;
}

/** @param {{path?:string,code?:string|number,status?:number,method?:string,source?:string,commit?:string}} context */
export function safeEvent(event, runtime, context = {}) {
  const exception = event.exception?.values?.at(-1);
  if (!exception || !["api", "web", "obs"].includes(runtime)) return null;
  const api = runtime === "api";
  const type = types.has(exception.type) ? exception.type : "Error";
  const section = area(context.path, api);
  const code = api && codes.has(context.code) ? context.code : undefined;
  const message = typeof exception.value === "string" ? exception.value.slice(0, 512) : "";
  const reason = codes.get(code) ?? patterns.find(([pattern]) => pattern.test(message))?.[1] ?? "Unexpected failure";
  const frames = (exception.stacktrace?.frames ?? []).slice(-30).flatMap(frame => {
    if (typeof frame?.filename !== "string") return [];
    const path = frame.filename.replaceAll("\\", "/").split(/[?#]/)[0];
    const file = api
      ? path.match(/(?:^|\/)((?:backend\/src|shared)\/(?:[\w-]+\/)*[\w.-]+\.m?js)$/)?.[1]
      : path.match(/^(?:https?:\/\/[^/]+)?\/?(assets\/(?:locales\/)?[\w.-]+-[\w-]{8}\.js)$/)?.[1];
    return file ? [{ filename: file, lineno: coordinate(frame.lineno), colno: coordinate(frame.colno), in_app: true }] : [];
  });
  const status = api && Number.isInteger(context.status) && context.status >= 500 && context.status <= 599
    ? context.status : undefined;
  const method = api && methods.has(context.method) ? context.method : undefined;
  const source = sources.has(context.source) ? context.source : "unknown";
  const tags = { runtime, area: section, source,
    ...(status && { http_status: String(status) }), ...(method && { method }),
    ...(code && { error_code: String(code) }) };
  const release = typeof context.commit === "string" && /^[a-f0-9]{40}$/.test(context.commit)
    ? "character-counter@" + context.commit : undefined;
  const value = [runtime, section !== runtime && section, method, status, reason].filter(Boolean).join(" · ");
  return {
    event_id: typeof event.event_id === "string" && /^[a-f0-9]{32}$/.test(event.event_id) ? event.event_id : undefined,
    timestamp: Number.isFinite(event.timestamp) ? event.timestamp : undefined, platform: api ? "node" : "javascript",
    type: undefined, level: /** @type {const} */ ("error"), tags, release,
    environment: release ? "production" : "local",
    fingerprint: ["{{ default }}", runtime, section, String(reason)],
    exception: { values: [{ type, value, stacktrace: { frames } }] },
  };
}
