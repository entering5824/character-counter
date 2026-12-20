import { createHash } from "node:crypto";
import { once } from "node:events";
import { games } from "../assets/target.mjs";
import { inspectRecords } from "./integrity.mjs";

export function createOperations(db, inventory, live, bucket) {
  const list = async () => (await Promise.all(games.map(g => inventory.scan(g)))).flatMap(result => result.assets);
  return {
    async report() {
      const [users, characters, scores, assets] = await Promise.all([
        db.collection("users").find({}, { projection: { username: 1 } }).toArray(),
        db.collection("characters").find({}, { projection: { slug: 1, game: 1, signatureWeapon: 1, imagePath: 1 } }).toArray(),
        db.collection("scores").find({}, { projection: { history: 0 } }).toArray(), list().catch(() => null),
      ]);
      const stem = path => path.toLowerCase().replace(/^gi\/weapons\//, "gi/equipment/").replace(/\.[^.]+$/, "");
      const paths = new Set(assets?.filter(a => a.ready).map(a => stem(a.storagePath)));
      const missing = assets ? [] : null;
      if (missing) for (const c of characters) {
        for (const [folder, item] of [["characters", c], ["equipment", c.signatureWeapon]]) {
          if (!item?.slug) continue;
          const prefix = c.game + "/" + folder + "/";
          const stored = stem(item.imagePath || "");
          if (stored.startsWith(prefix) && paths.has(stored)) continue;
          if (!paths.has(prefix + item.slug)) missing.push(prefix + item.slug);
        }
      }
      return { bucket, live, objects: assets?.length ?? null, missing, counts: { users: users.length, scores: scores.length, characters: characters.length }, rows: inspectRecords({ users, characters, scores }) };
    },
    async archive(res, records) {
      const objects = await inventory.archiveObjects();
      const manifest = [];
      res.type("application/x-ndjson");
      async function write(value) {
        if (res.destroyed) throw new Error("Download interrupted");
        if (!res.write(JSON.stringify(value) + "\n")) await once(res, "drain");
      }
      if (records) await write({ records });
      for (const asset of objects) {
        const bytes = await inventory.download(asset.storagePath);
        if (!bytes.length || bytes.length !== asset.size) throw new Error("Object size mismatch");
        const sha256 = createHash("sha256").update(bytes).digest("hex");
        manifest.push({ path: asset.storagePath, sha256 });
        await write({ path: asset.storagePath, data: bytes.toString("base64") });
      }
      res.end(JSON.stringify({ bucket, manifest, database: records?.sha256 || null }) + "\n");
    },
  };
}
