import { createSessionToken, serializeUser } from "../auth.mjs";
import { loginSchema } from "../validation/auth.schemas.mjs";
import { hashPasswordString, isPasswordHashString, verifyUserPassword } from "../../src/modules/auth/passwords.mjs";
export function createAuthService(usersRepository) {
  return {
    async login(payload) {
      const input = loginSchema.parse(payload);
      let user = await usersRepository.findByUsername(input.username);
      const invalid = () => Object.assign(new Error("invalid credentials"), { status: 401 });
      if (!user || user.active === false) throw invalid();
      if (user.credential || isPasswordHashString(user.password)) {
        if (!await verifyUserPassword(input.password, user)) throw invalid();
      } else {
        if (!await verifyUserPassword(input.password, user)) throw invalid();
        const hashedPassword = await hashPasswordString(input.password);
        user = await usersRepository.upgradeLegacyCredential({ username: user.username, expectedPassword: user.password, hashedPassword });
        if (!user) {
          user = await usersRepository.findByUsername(input.username);
          if (!user || user.active === false || !await verifyUserPassword(input.password, user)) throw invalid();
        }
      }
      return { user: serializeUser(user), token: createSessionToken(user) };
    },

    async logout(username) { await usersRepository.revokeSessions(username); },
  };
}
