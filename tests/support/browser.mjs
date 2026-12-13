import { chromium } from "playwright";
import { join } from "node:path";
import { tmpdir } from "node:os";

export const output = process.env.QA_DIR || join(tmpdir(), "character-counter-qa");
export function launchBrowser() {
  const channel = process.env.PLAYWRIGHT_CHANNEL;
  return chromium.launch(channel ? { channel } : {});
}

// Override only the output directory when comparing a saved build with dist.
export const build = process.env.QA_BUILD_DIR ? { outDir: process.env.QA_BUILD_DIR } : {};

export function fixturePath(name) {
  const path = process.env[name];
  if (!path) throw new Error('Set ' + name + ' to your private fixture path. See docs/testing.md.');
  return path;
}
