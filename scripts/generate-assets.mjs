import fs from "node:fs/promises";
import path from "node:path";

const projectRoot = path.resolve(process.cwd());

const PUBLIC_DIR = path.join(projectRoot, "public");
const ICON_DIR = path.join(PUBLIC_DIR, "icon");
const WENGINE_DIR = path.join(PUBLIC_DIR, "w-engine");

const OUTPUT_DIR = path.join(projectRoot, "src", "lib");
const OUTPUT_FILE = path.join(OUTPUT_DIR, "assets.generated.json");

const EXT_PRIORITY = [".webp", ".png", ".jpg", ".jpeg", ".gif", ".svg"];
const IMAGE_EXTS = new Set(EXT_PRIORITY);

async function listImages(dir) {
  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    const files = entries
      .filter((e) => e.isFile())
      .map((e) => e.name)
      .filter((name) => IMAGE_EXTS.has(path.extname(name).toLowerCase()));

    // Deduplicate by basename (prefer webp > png > jpg...)
    const bestByBase = new Map();
    for (const name of files) {
      const ext = path.extname(name).toLowerCase();
      const base = path.basename(name, ext);
      const prev = bestByBase.get(base);
      if (!prev) {
        bestByBase.set(base, name);
        continue;
      }
      const prevExt = path.extname(prev).toLowerCase();
      const prevRank = EXT_PRIORITY.indexOf(prevExt);
      const nextRank = EXT_PRIORITY.indexOf(ext);
      if (nextRank !== -1 && (prevRank === -1 || nextRank < prevRank)) {
        bestByBase.set(base, name);
      }
    }

    return Array.from(bestByBase.values()).sort((a, b) => a.localeCompare(b, "en"));
  } catch {
    return [];
  }
}

async function main() {
  const iconFiles = await listImages(ICON_DIR);
  const wEngineFiles = await listImages(WENGINE_DIR);

  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  await fs.writeFile(
    OUTPUT_FILE,
    JSON.stringify({ iconFiles, wEngineFiles }, null, 2) + "\n",
    "utf8",
  );

  // eslint-disable-next-line no-console
  console.log(
    `[generate-assets] icons=${iconFiles.length} w-engines=${wEngineFiles.length} -> ${path.relative(projectRoot, OUTPUT_FILE)}`,
  );
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error("[generate-assets] failed", err);
  process.exitCode = 1;
});

