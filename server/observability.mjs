const MAX_DURATION_SAMPLES = 500;
const MAX_ROUTE_KEYS = 80;

function normalizeRouteKey(req) {
  const method = String(req.method || "GET").toUpperCase();
  const path = String(req.route?.path || req.path || "/")
    .replace(/[a-f0-9]{24}/gi, ":id")
    .replace(/\d{4,}/g, ":n")
    .slice(0, 120);
  return `${method} ${path}`;
}

function percentile(values, p) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Math.round(sorted[index]);
}

export function createHttpMetrics(options = {}) {
  const now = options.now || Date.now;
  const startedAt = options.startedAt || now();
  const state = {
    startedAt,
    totalRequests: 0,
    inFlight: 0,
    statusBuckets: { "2xx": 0, "3xx": 0, "4xx": 0, "5xx": 0 },
    methods: {},
    routes: new Map(),
    durationsMs: [],
    lastError: null,
  };

  function recordRoute(routeKey, statusCode, durationMs) {
    if (!state.routes.has(routeKey) && state.routes.size >= MAX_ROUTE_KEYS) return;
    const current = state.routes.get(routeKey) || { count: 0, errorCount: 0, totalDurationMs: 0, maxDurationMs: 0, lastStatus: 0 };
    current.count += 1;
    if (statusCode >= 500) current.errorCount += 1;
    current.totalDurationMs += durationMs;
    current.maxDurationMs = Math.max(current.maxDurationMs, durationMs);
    current.lastStatus = statusCode;
    state.routes.set(routeKey, current);
  }

  function middleware(req, res, next) {
    const start = now();
    state.totalRequests += 1;
    state.inFlight += 1;
    const method = String(req.method || "GET").toUpperCase();
    state.methods[method] = (state.methods[method] || 0) + 1;

    res.on("finish", () => {
      state.inFlight = Math.max(0, state.inFlight - 1);
      const durationMs = Math.max(0, now() - start);
      const statusCode = Number(res.statusCode || 0);
      const bucket = statusCode >= 500 ? "5xx" : statusCode >= 400 ? "4xx" : statusCode >= 300 ? "3xx" : "2xx";
      state.statusBuckets[bucket] += 1;
      state.durationsMs.push(durationMs);
      if (state.durationsMs.length > MAX_DURATION_SAMPLES) state.durationsMs.shift();
      recordRoute(normalizeRouteKey(req), statusCode, durationMs);
      if (statusCode >= 500) {
        state.lastError = {
          requestId: req.requestId || "",
          method,
          path: String(req.path || "").slice(0, 160),
          statusCode,
          at: new Date().toISOString(),
        };
      }
    });

    next();
  }

  function getSnapshot() {
    const routes = Array.from(state.routes.entries()).map(([route, item]) => ({
      route,
      count: item.count,
      errorCount: item.errorCount,
      avgDurationMs: item.count ? Math.round(item.totalDurationMs / item.count) : 0,
      maxDurationMs: item.maxDurationMs,
      lastStatus: item.lastStatus,
    })).sort((a, b) => b.count - a.count).slice(0, 25);

    return {
      ok: true,
      startedAt: new Date(state.startedAt).toISOString(),
      uptimeSeconds: Math.round((now() - state.startedAt) / 1000),
      totalRequests: state.totalRequests,
      inFlight: state.inFlight,
      statusBuckets: { ...state.statusBuckets },
      methods: { ...state.methods },
      latency: {
        samples: state.durationsMs.length,
        p50Ms: percentile(state.durationsMs, 50),
        p95Ms: percentile(state.durationsMs, 95),
        p99Ms: percentile(state.durationsMs, 99),
      },
      routes,
      lastError: state.lastError,
      generatedAt: new Date().toISOString(),
    };
  }

  return { middleware, getSnapshot };
}
