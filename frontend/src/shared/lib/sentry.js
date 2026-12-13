export function initClientSentry() {
  return { enabled: false };
}

export function captureClientException(error, context) {
  // Telemetry is disabled. Keep the error boundary interface stable.
  void error;
  void context;
}
