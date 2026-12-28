import { loginSchema } from "./auth.schemas.mjs";
import { randomBytes } from "node:crypto";
import { hashPasswordString, isPasswordHashString, verifyPassword } from "./passwords.mjs";

function invalidCredentials() {
  return Object.assign(new Error("invalid credentials"), { status: 401 });
}
// Fixed, non-secret dummy credential equalizes the dominant work for absent users.
const dummyCredential = { algorithm: "scrypt-v1", salt: "AAAAAAAAAAAAAAAAAAAAAA", digest: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" };

export function createAuthenticationService({ users, issueSession, serializeUser }) {
  return {
    async updatePassword(action, actor, { username, password, newPassword }) {
      const recovering = action === "recover";
      const generating = action === "code";
      if (!generating && (typeof newPassword !== "string" || newPassword.length < 8 ||
          newPassword.length > 500 || newPassword === password)) {
        throw Object.assign(new Error("invalid new password"), { status: 400 });
      }
      const user = recovering ? await users.findByUsername(username.trim()) : actor;
      const hash = recovering ? user?.recoveryHash : user?.credential ?? user?.password;
      const valid = await verifyPassword(password, hash || dummyCredential);
      if (!valid || !hash || user.active === false) {
        throw Object.assign(new Error("invalid credentials"), { status: 403 });
      }
      const code = generating ? randomBytes(24).toString("base64url") : null;
      const updatedAt = new Date();
      const changes = code
        ? { $set: { recoveryHash: await hashPasswordString(code), updatedAt } }
        : { $set: { password: await hashPasswordString(newPassword), updatedAt },
            $unset: { credential: "", recoveryHash: "" }, $inc: { sessionVersion: 1 } };
      if (!await users.updateSecret(user, changes)) {
        if (recovering) throw Object.assign(new Error("invalid credentials"), { status: 403 });
        throw invalidCredentials();
      }
      return { code };
    },
    async login(input, selector = undefined) {
      const parsed = loginSchema.safeParse(input);
      if (!parsed.success) throw Object.assign(new Error("invalid login input"), { status: 400 });
      const { username, password } = parsed.data;
      const user = await users.findByUsername(username);
      const credential = user?.credential ?? (isPasswordHashString(user?.password) ? user.password : null);
      const valid = await verifyPassword(password, credential || dummyCredential);
      if (!valid || !credential || user.active === false) throw invalidCredentials();
      if (users.recordActivity && !await users.recordActivity(user, true)) throw invalidCredentials();
      return { user: serializeUser(user), token: await issueSession(user, selector) };
    },

  };
}
