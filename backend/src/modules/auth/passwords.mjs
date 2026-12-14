import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derive = promisify(scryptCallback);
let running = 0;
async function scrypt(password, salt, length) {
  if (running >= 4) {
    console.warn(JSON.stringify({ event: "authentication_security", reason: "hash_saturation", time: new Date().toISOString() }));
    throw Object.assign(new Error("authentication temporarily busy"), { status: 503 });
  }
  running++;
  try { return await derive(password, salt, length); }
  finally { running--; }
}
const FORMAT = "scrypt-v1";
const KEY_LENGTH = 64;
const STORED_PREFIX = `${FORMAT}$`;

// Keep the stored value a string in the existing `users.password` field while
// marking hashed values so they cannot be confused with legacy plaintext.
export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, KEY_LENGTH);
  return { algorithm: FORMAT, salt: salt.toString("base64url"), digest: key.toString("base64url") };
}

export function encodePasswordHash(credential) {
  if (!credential || credential.algorithm !== FORMAT || typeof credential.salt !== "string" || typeof credential.digest !== "string") throw new Error("invalid password credential");
  return `${STORED_PREFIX}${credential.salt}$${credential.digest}`;
}

export function decodePasswordHash(value) {
  if (typeof value !== "string" || !value.startsWith(STORED_PREFIX)) return null;
  const [, salt, digest, extra] = value.split("$");
  if (!/^[A-Za-z0-9_-]{22}$/.test(salt || "") || !/^[A-Za-z0-9_-]{86}$/.test(digest || "") || extra !== undefined) return null;
  return { algorithm: FORMAT, salt, digest };
}

export async function hashPasswordString(password) {
  return encodePasswordHash(await hashPassword(password));
}

export function isPasswordHashString(value) {
  return Boolean(decodePasswordHash(value));
}

export async function verifyPassword(password, credential) {
  if (typeof credential === "string") credential = decodePasswordHash(credential);
  if (typeof password !== "string" || !credential || credential.algorithm !== FORMAT) return false;
  if (typeof credential.salt !== "string" || !/^[A-Za-z0-9_-]{22}$/.test(credential.salt)) return false;
  if (typeof credential.digest !== "string" || !/^[A-Za-z0-9_-]{86}$/.test(credential.digest)) return false;
  const salt = Buffer.from(credential.salt, "base64url");
  const expected = Buffer.from(credential.digest, "base64url");
  if (salt.length !== 16 || expected.length !== KEY_LENGTH) return false;
  const actual = await scrypt(password, salt, KEY_LENGTH);
  return timingSafeEqual(actual, expected);
}

export function verifyLegacyPassword(password, stored) {
  if (typeof password !== "string" || typeof stored !== "string") return false;
  const candidate = Buffer.from(password);
  const expected = Buffer.from(stored);
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

export async function verifyUserPassword(password, user) {
  const credential = user?.credential || decodePasswordHash(user?.password);
  return credential ? verifyPassword(password, credential) : verifyLegacyPassword(password, user?.password);
}
