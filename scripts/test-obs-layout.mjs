import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { calculateObsFitScale, resolveObsLayoutMode } from "../src/lib/obsLayout.js";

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

const fitCases = [
  { viewport: [1920, 1080], content: [1200, 600], requested: 1, expected: 1 },
  { viewport: [1920, 200], content: [1600, 400], requested: 1, expected: 0.5 },
  { viewport: [400, 800], content: [800, 600], requested: 1, expected: 0.5 },
  { viewport: [800, 600], content: [800, 600], requested: 2, expected: 0.5 },
];

for (const { viewport, content, requested, expected } of fitCases) {
  assert.equal(
    calculateObsFitScale(...viewport, ...content, requested),
    expected,
    `${viewport.join("x")} should fit ${content.join("x")} at ${expected}`,
  );
}

async function readCssWithLocalImports(url, seen = new Set()) {
  const filePath = fileURLToPath(url);
  if (seen.has(filePath)) return "";
  seen.add(filePath);

  const css = await readFile(url, "utf8");
  const dir = dirname(filePath);
  let expanded = css;

  for (const match of css.matchAll(/@import\s+["'](\.\/[^"']+)["'];/g)) {
    const importedPath = resolve(dir, match[1]);
    const importedCss = await readCssWithLocalImports(pathToFileURL(importedPath), seen);
    expanded += `\n/* expanded ${match[1]} */\n${importedCss}`;
  }

  return expanded;
}

const layoutCss = await readCssWithLocalImports(new URL("../src/pages/ObsLayout.css", import.meta.url));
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
assert.match(
  layoutCss,
  /\.obs-widget \.limited-pair__engine-slot\s*\{[^}]*top:\s*calc\(var\(--target-size\) - var\(--weapon-size\)\)/s,
  "equipment slot must be anchored to the character floor",
);
assert.match(
  layoutCss,
  /\.obs-widget\.mode-wide \.avatar-group\s*\{[^}]*align-items:\s*end/s,
  "wide avatar clusters must share a bottom alignment",
);
assert.match(
  layoutCss,
  /\.obs-page\s*\{[^}]*overflow:\s*hidden/s,
  "OBS page must clip overflow instead of exposing scrollbars",
);

console.log(`OBS layout checks passed (${viewportCases.length} viewport and ${fitCases.length} fit cases).`);
