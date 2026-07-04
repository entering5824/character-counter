import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolveObsLayoutMode } from "../src/lib/obsLayout.js";

const viewportCases = [
  { width: 1920, height: 1080, expected: "wide" },
  { width: 1280, height: 720, expected: "wide" },
  { width: 800, height: 600, expected: "compact" },
  { width: 400, height: 800, expected: "sidebar" },
  { width: 300, height: 600, expected: "mini" },
  { width: 200, height: 500, expected: "mini" },
  { width: 100, height: 300, expected: "mini" },
];

for (const { width, height, expected } of viewportCases) {
  assert.equal(
    resolveObsLayoutMode(width, height),
    expected,
    `${width}x${height} should resolve to ${expected}`,
  );
}

const layoutCss = await readFile(new URL("../src/pages/ObsLayout.css", import.meta.url), "utf8");
const obsSource = await readFile(new URL("../src/pages/Obs.jsx", import.meta.url), "utf8");

for (const mode of ["wide", "compact", "sidebar", "mini"]) {
  assert.match(layoutCss, new RegExp(`\\.obs-widget\\.mode-${mode}\\b`), `missing ${mode} CSS contract`);
}

for (const variable of [
  "--tracker-width",
  "--target-size",
  "--weapon-size",
  "--small-card-size",
  "--counter-size",
  "--gap",
  "--font-label",
  "--font-number",
  "--font-small",
]) {
  assert.ok(layoutCss.includes(variable), `missing shared variable ${variable}`);
}

assert.ok(!layoutCss.includes("width: 100vw"), "HUD geometry must not force full viewport width");
assert.ok(!layoutCss.includes("min-height: 100vh"), "HUD geometry must not force full viewport height");
assert.ok(!layoutCss.includes("transform: scale("), "scale must participate in layout footprint");
assert.ok(obsSource.includes("obs-targets"), "selected targets need a named layout cluster");
assert.ok(obsSource.includes("obs-character-grid"), "standard characters need a named layout cluster");
assert.ok(obsSource.includes("ObsLimitPair"), "limited target and equipment need one component boundary");
assert.ok(obsSource.includes("limited-pair__character-slot"), "limited pair needs a character anchor slot");
assert.ok(obsSource.includes("limited-pair__engine-slot"), "limited pair needs an equipment overlay slot");
assert.ok(!obsSource.includes("limited-pair__counts"), "pair counters must stay inside their visual slots");
assert.match(
  layoutCss,
  /\.obs-widget \.limited-pair__engine-slot\s*\{[^}]*position:\s*absolute/s,
  "equipment slot must overlay inside its pair",
);

console.log(`OBS layout checks passed (${viewportCases.length} viewport cases).`);
