// Build a new event so SDK additions cannot leak request data, users or breadcrumbs.
export function safeEvent(event, runtime) {
  const exception = event.exception?.values?.at(-1);
  if (!exception) return null;
  const type = ["TypeError", "RangeError", "SyntaxError", "ReferenceError", "AbortError"].includes(exception.type)
    ? exception.type : "Error";
  const frames = (exception.stacktrace?.frames ?? []).flatMap(frame => {
    const path = (frame.filename ?? "").replaceAll("\\", "/").split(/[?#]/)[0];
    const file = runtime === "api"
      ? path.match(/(?:backend\/src|shared)\/[\w./-]+\.m?js$/)?.[0]
      : path.match(/assets\/[\w/-]+\.js$/)?.[0];
    return file ? [{ filename: file, lineno: frame.lineno, colno: frame.colno, in_app: true }] : [];
  });
  return {
    event_id: event.event_id, timestamp: event.timestamp, platform: event.platform,
    type: undefined, level: /** @type {const} */ ("error"), tags: { runtime },
    exception: { values: [{ type, value: runtime + " exception", stacktrace: { frames } }] },
  };
}
