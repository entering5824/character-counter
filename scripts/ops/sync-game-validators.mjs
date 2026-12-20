import "dotenv/config";
import { MongoClient } from "mongodb";
import { GAME_IDS } from "../../shared/games/ids.js";

const [mode = "--dry-run", confirmation] = process.argv.slice(2);
const { MONGODB_URI: uri, MONGODB_DB: name, APP_ENV } = process.env;
if (!uri || !name || !["--dry-run", "--apply"].includes(mode) ||
    (mode === "--apply" && confirmation !== name) || (APP_ENV === "staging" && name !== "GachaCounter_staging")) {
  throw Error("Use --dry-run or --apply <exact database name> with MONGODB_URI and MONGODB_DB");
}
const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
try {
  const db = client.db(name);
  for (const collection of ["characters", "scores"]) {
    const metadata = await db.listCollections({ name: collection }, { nameOnly: false }).next();
    if (!metadata) throw Error("Missing collection " + collection);
    const validator = metadata.options?.validator;
    const allowed = validator?.$jsonSchema?.properties?.game?.enum;
    if (!Array.isArray(allowed)) {
      console.log(collection, "no top-level game enum, check custom validators before rollout");
      continue;
    }
    const additions = GAME_IDS.filter(id => !allowed.includes(id));
    console.log(collection, mode, { additions });
    if (mode === "--apply" && additions.length) {
      allowed.push(...additions);
      await db.command({ collMod: collection, validator });
    }
  }
} finally { await client.close(); }
