import fs from "node:fs/promises";
import path from "node:path";
import { GAME_IDS } from "../src/lib/games/registry.js";

const projectRoot = path.resolve(process.cwd());
const outputFile = path.join(projectRoot, "src", "lib", "assets.generated.json");
const repository = process.env.ASSET_GITHUB_REPOSITORY || "entering5824/VeriAsStat";
const ref = process.env.ASSET_GITHUB_REF || "main";
const treeApi = `https://api.github.com/repos/${repository}/git/trees/${encodeURIComponent(ref)}?recursive=1`;
const imagePattern = /\.(webp|png|jpe?g|gif|svg)$/i;
const extensionPriority = [".webp", ".png", ".jpg", ".jpeg", ".gif", ".svg"];

const sourcePaths = Object.freeze({
  zzz: {
    icon: "public/images/zzz/characters/icon",
    equipment: "public/images/zzz/w-engine",
  },
  gi: {
    icon: "public/images/gi/characters/icon",
    equipment: "public/images/gi/weapons/weapons",
  },
  hsr: {
    icon: "public/images/hsr/characters/icon",
    equipment: null,
  },
  ww: {
    icon: null,
    equipment: null,
  },
});

function listFiles(tree, directory) {
  if (!directory) return [];
  const prefix = `${directory}/`;
  const candidates = tree
    .filter((entry) => entry.type === "blob" && entry.path.startsWith(prefix))
    .map((entry) => entry.path.slice(prefix.length))
    .filter((name) => !name.includes("/") && imagePattern.test(name))
    .filter((name) => {
      const basename = path.basename(name, path.extname(name));
      return !/^\d+$/.test(basename) && basename.toLowerCase() !== "characters";
    });

  const preferredByBasename = new Map();
  for (const name of candidates) {
    const extension = path.extname(name).toLowerCase();
    const basename = path.basename(name, extension).toLowerCase();
    const current = preferredByBasename.get(basename);
    if (!current) {
      preferredByBasename.set(basename, name);
      continue;
    }

    const currentRank = extensionPriority.indexOf(path.extname(current).toLowerCase());
    const nextRank = extensionPriority.indexOf(extension);
    if (nextRank < currentRank) preferredByBasename.set(basename, name);
  }

  return [...preferredByBasename.values()].sort((a, b) => a.localeCompare(b, "en"));
}

async function fetchRepositoryTree() {
  const token = process.env.GITHUB_TOKEN || process.env.ASSET_GITHUB_TOKEN;
  const response = await fetch(treeApi, {
    headers: {
      Accept: "application/vnd.github+json",
      "User-Agent": "character-counter-asset-generator",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!response.ok) throw new Error(`GitHub tree request failed: ${response.status}`);
  const payload = await response.json();
  if (!Array.isArray(payload.tree) || payload.truncated) {
    throw new Error("GitHub returned an incomplete repository tree.");
  }
  return payload.tree;
}

async function useExistingManifest(error) {
  try {
    const current = JSON.parse(await fs.readFile(outputFile, "utf8"));
    if (!current?.games || typeof current.games !== "object") throw new Error("missing games map");
    console.warn(
      `[generate-assets] GitHub is unavailable (${error.message}); using committed ${path.relative(projectRoot, outputFile)}.`,
    );
    return true;
  } catch (manifestError) {
    console.error(`[generate-assets] existing manifest is invalid: ${manifestError.message}`);
    return false;
  }
}

async function main() {
  const tree = await fetchRepositoryTree();
  const assetsByGame = {
    repository,
    ref,
    games: {},
  };

  for (const gameId of GAME_IDS) {
    const paths = sourcePaths[gameId];
    const iconFiles = listFiles(tree, paths.icon);
    const equipmentFiles = listFiles(tree, paths.equipment);
    assetsByGame.games[gameId] = {
      iconBasePath: paths.icon,
      equipmentBasePath: paths.equipment,
      iconFiles,
      equipmentFiles,
    };
    console.log(`[generate-assets] ${gameId}: icons=${iconFiles.length} equipment=${equipmentFiles.length}`);
  }

  await fs.writeFile(outputFile, `${JSON.stringify(assetsByGame, null, 2)}\n`, "utf8");
  console.log(`[generate-assets] source=https://github.com/${repository}/tree/${ref}`);
  console.log(`[generate-assets] wrote ${path.relative(projectRoot, outputFile)}`);
}

main().catch(async (error) => {
  if (await useExistingManifest(error)) return;
  console.error("[generate-assets] failed", error);
  process.exitCode = 1;
});
