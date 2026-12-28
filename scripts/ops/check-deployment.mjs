import "dotenv/config";
import { deploymentErrors } from "./deployment-config.mjs";
import { targetConfig } from "../../backend/src/modules/assets/target.mjs";

const errors = deploymentErrors(process.env);
try { targetConfig(); }
catch { errors.push("Check APP_ENV, MONGODB_DB, SUPABASE_BUCKET and SUPABASE_URL"); }
if (errors.length) {
  for (const error of errors) console.error(error);
  process.exitCode = 1;
} else {
  console.log("Deployment configuration passed offline checks");
}
