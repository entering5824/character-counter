import "dotenv/config";
import { MongoClient } from "mongodb";
import { isPasswordHashString } from "../../backend/src/modules/auth/passwords.mjs";

if (!process.argv.includes("--read-only") || !process.env.MONGODB_URI || !process.env.MONGODB_DB) throw Error("Requires --read-only, MONGODB_URI and MONGODB_DB");
const client = new MongoClient(process.env.MONGODB_URI, { appName: "legacy-credential-count-read-only", serverSelectionTimeoutMS: 10000 });
try {
  await client.connect();
  const counts = { versioned: 0, credentialObject: 0, legacyOrInvalid: 0 };
  for await (const user of client.db(process.env.MONGODB_DB).collection("users").find({}, { projection: { password: 1, credential: 1 } })) {
    if (user.credential) counts.credentialObject++;
    else if (isPasswordHashString(user.password)) counts.versioned++;
    else counts.legacyOrInvalid++;
  }
  if (counts.legacyOrInvalid || counts.credentialObject) process.exitCode = 1;
  console.log(JSON.stringify({ counts, warning: "Credential objects and malformed records require separate verification; no credentials are printed." }));
} finally { await client.close(); }
