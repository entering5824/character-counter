// Keep polling until MongoDB has opened the watch and sent the ready event.
export function subscribeObsChanges(game, owner, onChange, onDisconnect, runtime = window) {
  if (!owner || !runtime.EventSource) return () => {};
  const query = new URLSearchParams({ game, owner });
  let source;
  let watchdog;
  let retry;
  let stopped = false;
  const disconnect = () => {
    runtime.clearTimeout(watchdog);
    source?.close();
    source = null;
    if (stopped) return;
    onDisconnect();
    runtime.clearTimeout(retry);
    retry = runtime.setTimeout(connect, 30000);
  };
  const arm = delay => {
    runtime.clearTimeout(watchdog);
    watchdog = runtime.setTimeout(disconnect, delay);
  };
  function connect() {
    if (stopped) return;
    try {
      const stream = new runtime.EventSource("/api/obs/events?" + query);
      source = stream;
      arm(10000);
      for (const type of ["ready", "heartbeat", "changed"]) {
        stream.addEventListener(type, () => {
          if (stopped || source !== stream) return;
          arm(40000);
          if (type !== "heartbeat") onChange();
        });
      }
      stream.onerror = () => { if (source === stream) disconnect(); };
    } catch { disconnect(); }
  }
  connect();
  return () => {
    stopped = true;
    runtime.clearTimeout(retry);
    disconnect();
  };
}
