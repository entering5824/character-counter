export function registerServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  if (import.meta.env.DEV) return;
  const register = () => {
    const initialVisit = !navigator.serviceWorker.controller;
    navigator.serviceWorker.register("/sw.js").then(async () => {
      if (!initialVisit) return;
      const registration = await navigator.serviceWorker.ready;
      // Modules loaded before clients.claim() never generated a worker fetch event.
      const sent = new Set();
      const prime = (urls, initial = false) => {
        const assets = [];
        for (const name of urls) {
          const url = new URL(name);
          if (url.origin !== location.origin || !url.pathname.startsWith("/assets/") ||
              url.search || url.hash || sent.has(url.pathname)) continue;
          sent.add(url.pathname);
          assets.push(url.pathname);
        }
        if (initial || assets.length) registration.active?.postMessage({ type: "first-visit", assets });
      };
      // A dynamic import can start before activation and finish after the first snapshot.
      if (typeof PerformanceObserver !== "undefined") {
        const observer = new PerformanceObserver(entries => prime(entries.getEntries().map(entry => entry.name)));
        observer.observe({ entryTypes: ["resource"] });
        window.setTimeout(() => observer.disconnect(), 30_000);
      }
      prime([
        ...performance.getEntriesByType("resource").map(entry => entry.name),
        ...Array.from(document.querySelectorAll("link[href],script[src]"), element =>
          element instanceof HTMLLinkElement ? element.href : /** @type {HTMLScriptElement} */ (element).src),
      ], true);
    }).catch(() => {
      // Cache is a progressive enhancement; never block the dashboard/OBS.
    });
  };
  if (document.readyState === "complete") register();
  else window.addEventListener("load", register, { once: true });
}
