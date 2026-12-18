import "dotenv/config";
import { randomUUID } from "node:crypto";
import { closeDB, getDB } from "../../backend/legacy/db.mjs";
import { loginSchema } from "../../backend/legacy/validation/auth.schemas.mjs";
import { hashPasswordString } from "../../backend/src/modules/auth/passwords.mjs";
const [, , usernameArg, passwordArg, roleArg = "admin"] = process.argv;
const role = roleArg === "user" ? "user" : roleArg === "admin" ? "admin" : null;
if (!role) { console.error("Usage: npm run user:set -- <username> <password> [admin|user]"); process.exit(1); }
const { username, password } = loginSchema.parse({ username: usernameArg, password: passwordArg });
try { const db = await getDB(); const now = new Date(); const hashedPassword = await hashPasswordString(password); await db.collection("users").updateOne({ username }, { $set: { password: hashedPassword, role, active: true, updatedAt: now }, $unset: { credential: "" }, $setOnInsert: { createdAt: now, sessionEpoch: randomUUID() }, $inc: { sessionVersion: 1 } }, { upsert: true }); console.log(`Updated ${username} as ${role}.`); } finally { await closeDB(); }
