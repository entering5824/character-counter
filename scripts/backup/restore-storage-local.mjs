import "./verify-storage-backup.mjs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, dirname, resolve } from "node:path";
import { sha256 } from "./lib/storage-backup.mjs";

const source = resolve(process.argv[2]);
if (!process.argv[3]) throw Error("Provide a new, private output directory");
const destination = resolve(process.argv[3]);
const manifest = JSON.parse(await readFile(join(source, "manifest.json"), "utf8"));
await mkdir(destination, { mode: 0o700 });
for (const item of manifest.objects) {
  const parts = item.storagePath.split("/");
  if (parts.some(part => !part || part.includes(String.fromCharCode(0)) || part === "." || part === ".." || /[\\:]/.test(part))) throw Error("Unsafe storage path");
  const output = join(destination, ...parts);
  await mkdir(dirname(output), { recursive: true, mode: 0o700 });
  const data = await readFile(join(source, "objects", sha256(item.storagePath) + ".bin"));
  await writeFile(output, data, { flag: "wx", mode: 0o600 });
  if (sha256(await readFile(output)) !== item.sha256) throw Error("Restored object mismatch");
}
console.log(manifest.objects.length, "objects restored locally and verified");
