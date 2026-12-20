import { loginSchema } from "./auth.schemas.mjs";
import { isPasswordHashString, verifyPassword } from "./passwords.mjs";

function invalidCredentials() {
  return Object.assign(new Error("invalid credentials"), { status: 401 });
}
// Fixed, non-secret dummy credential equalizes the dominant work for absent users.
const dummyCredential = { algorithm: "scrypt-v1", salt: "AAAAAAAAAAAAAAAAAAAAAA", digest: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" };

export function createAuthenticationService({ users, issueSession, serializeUser }) {
  return {
    async login(input) {
      const parsed = loginSchema.safeParse(input);
      if (!parsed.success) throw Object.assign(new Error("invalid login input"), { status: 400 });
      const { username, password } = parsed.data;
      const user = await users.findByUsername(username);
      const credential = user?.credential ?? (isPasswordHashString(user?.password) ? user.password : null);
      const valid = await verifyPassword(password, credential || dummyCredential);
      if (!valid || !credential || user.active === false) throw invalidCredentials();
      if (users.recordActivity && !await users.recordActivity(user, true)) throw invalidCredentials();
      return { user: serializeUser(user), token: await issueSession(user) };
    },

  };
}
