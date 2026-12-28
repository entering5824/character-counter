import { measurementLabels } from "../../../../shared/measurements.js";

const reported = new Set();
function enabled() {
  return document.querySelector('meta[name="cc-measurements"]') &&
    navigator.doNotTrack !== "1" && !Reflect.get(navigator, "globalPrivacyControl");
}

export function measureOnce(label) {
  if (!enabled() || !measurementLabels.includes(label) || reported.has(label)) return;
  reported.add(label);
  void fetch("/api/measurements", {
    method: "POST", mode: "same-origin", credentials: "omit", referrerPolicy: "no-referrer",
    keepalive: true, headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ label }),
  }).catch(() => {});
}

export function measureLanding() {
  if (!enabled() || reported.has("landing")) return;
  measureOnce("landing");
  void import("web-vitals").then(({ onLCP, onCLS, onINP }) => {
    const report = ({ name, rating }) => measureOnce(name + "_" + rating);
    onLCP(report);
    onCLS(report);
    onINP(report);
  }).catch(() => {});
}
