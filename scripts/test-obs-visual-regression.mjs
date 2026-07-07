import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const modes = ["wide", "compact", "sidebar", "mini"];
const themes = ["cyber", "minimal", "glass", "gacha"];
const requiredSelectors = [
  ".obs-page",
  ".obs-widget",
  ".match-ui",
  ".match-stats",
  ".avatar-group",
  ".obs-count-badge",
  ".obs-theme-cyber",
  ".obs-theme-minimal",
  ".obs-theme-glass",
  ".obs-theme-gacha",
  ".mode-wide",
  ".mode-compact",
  ".mode-sidebar",
  ".mode-mini",
];
const cssFiles = [
  "src/pages/Obs.css",
  "src/pages/ObsLayout.css",
  "src/pages/obs-css/obs.tokens.css",
  "src/pages/obs-css/obs.components.css",
  "src/pages/obs-css/obs.mode-compact.css",
  "src/pages/obs-css/obs.performance.css",
  "src/pages/obs-css/obs.skin.cyber.css",
  "src/pages/obs-css/obs.mode-wide-low-height.css",
  "src/pages/obs-css/obs.geometry.css",
  "src/pages/obs-css/obs.layout-wide.css",
  "src/pages/obs-css/obs.layout-compact.css",
  "src/pages/obs-css/obs.layout-sidebar.css",
  "src/pages/obs-css/obs.layout-mini.css",
];

const missingFiles = cssFiles.filter((file) => !fs.existsSync(path.resolve(file)));
if (missingFiles.length) throw new Error(`Missing OBS CSS files: ${missingFiles.join(", ")}`);

const cssByFile = Object.fromEntries(cssFiles.map((file) => [file, fs.readFileSync(path.resolve(file), "utf8")]));
const css = Object.values(cssByFile).join("\n");
for (const selector of requiredSelectors) {
  if (!css.includes(selector)) throw new Error(`Missing OBS visual contract selector: ${selector}`);
}
for (const mode of modes) {
  if (!css.includes(`mode-${mode}`)) throw new Error(`Missing OBS mode contract: mode-${mode}`);
}
for (const theme of themes) {
  if (!css.includes(`obs-theme-${theme}`)) throw new Error(`Missing OBS theme contract: obs-theme-${theme}`);
}

const outDir = path.resolve("docs/obs-visual-fixtures");
fs.mkdirSync(outDir, { recursive: true });
const manifest = {
  generatedAt: new Date().toISOString(),
  note: "DOM/CSS golden fixture manifest. Use this as lightweight CI guard before pixel-level Playwright screenshots.",
  cssHashes: {},
  fixtures: [],
};
for (const [file, content] of Object.entries(cssByFile)) {
  manifest.cssHashes[file] = crypto.createHash("sha256").update(content).digest("hex").slice(0, 16);
}
for (const mode of modes) {
  for (const theme of themes) {
    const html = `<!doctype html><meta charset="utf-8"><title>${mode}-${theme}</title>\n<body class="obs-overlay"><main class="obs-page"><section class="obs-widget match-ui mode-${mode} obs-theme-${theme} has-stats" data-layout-mode="${mode}" data-obs-theme="${theme}" data-obs-title="PULL TRACKER"><header class="obs-titlebar"><span>PULL TRACKER</span><small>Fixture</small></header><div class="match-stats"><div class="stat win"><span class="stat__label">WIN</span><span class="stat__value">12</span></div><div class="stat lose"><span class="stat__label">LOSE</span><span class="stat__value">3</span></div></div><div class="avatar-group"><div class="limited-group obs-targets"><div class="avatar-row"><div class="avatar-stack"><div class="avatar-shape avatar-shape--limited"><img alt="fixture"></div><span class="obs-count-badge">3</span></div><div class="avatar-stack avatar-stack--engine"><div class="avatar-shape avatar-shape--engine"><img alt="engine"></div><span class="obs-count-badge">1</span></div></div></div><div class="standard-group"><div class="avatar-stack"><div class="avatar-shape"><img alt="standard"></div><span class="obs-count-badge">7</span></div></div></div></section></main></body>`;
    const filename = `${mode}-${theme}.html`;
    fs.writeFileSync(path.join(outDir, filename), html);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="180" role="img" aria-label="${mode} ${theme} OBS golden"><rect width="960" height="180" fill="#050507"/><rect x="16" y="16" width="928" height="148" rx="24" fill="#111827" stroke="#8b5cf6" stroke-width="2"/><text x="42" y="58" fill="#e5e7eb" font-family="monospace" font-size="26" font-weight="800">${mode.toUpperCase()} · ${theme.toUpperCase()}</text><circle cx="92" cy="112" r="34" fill="#38bdf8" opacity="0.75"/><circle cx="148" cy="112" r="34" fill="#a78bfa" opacity="0.75"/><rect x="760" y="52" width="130" height="72" rx="14" fill="#0f172a" stroke="#22d3ee"/><text x="786" y="96" fill="#f8fafc" font-family="monospace" font-size="24" font-weight="900">12/3</text></svg>`;
    const svgFilename = `${mode}-${theme}.svg`;
    fs.writeFileSync(path.join(outDir, svgFilename), svg);
    manifest.fixtures.push({
      mode,
      theme,
      file: filename,
      svg: svgFilename,
      hash: crypto.createHash("sha256").update(html).digest("hex").slice(0, 16),
      visualHash: crypto.createHash("sha256").update(svg).digest("hex").slice(0, 16),
    });
  }
}
fs.writeFileSync(path.join(outDir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`[test-obs-visual-regression] verified selectors and generated ${modes.length * themes.length} HTML + SVG golden fixtures + manifest`);
