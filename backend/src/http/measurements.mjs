import { measurementLabels } from "../../../shared/measurements.js";

export function registerMeasurements(app, requireUser, requireCapability) {
  const since = new Date().toISOString();
  const counts = Object.fromEntries(measurementLabels.map(label => [label, 0]));
  let minute = 0;
  let volume = 0;
  app.post("/api/measurements", (req, res) => {
    if (req.get("sec-fetch-site") !== "same-origin" || req.get("dnt") === "1" ||
      req.get("sec-gpc") === "1") return res.sendStatus(403);
    const { label } = req.body ?? {};
    if (typeof label !== "string" || !Object.hasOwn(counts, label) ||
      Object.keys(req.body).length !== 1) return res.sendStatus(400);
    const now = Math.floor(Date.now() / 60000);
    if (minute !== now) { minute = now; volume = 0; }
    if (++volume > 1200) return res.sendStatus(429);
    counts[label]++;
    return res.status(204).end();
  });
  app.get("/api/admin/analytics/measurements", requireUser, requireCapability("analytics"),
    (_req, res) => res.json({ since, counts }));
}
