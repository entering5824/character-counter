import { createSessionToken, serializeUser } from "../auth.mjs";
import { loginSchema } from "../validation/auth.schemas.mjs";
import { hashPasswordString, isPasswordHashString, verifyUserPassword } from "../../rebuild/server/auth/passwords.mjs";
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
    async changePassword(username, payload) {
      const currentPassword = payload?.currentPassword;
      const newPassword = payload?.newPassword;
      if (typeof currentPassword !== "string" || !currentPassword.length || currentPassword.length > 500 || typeof newPassword !== "string" || newPassword.length < 8 || newPassword.length > 500) throw Object.assign(new Error("invalid password change"), { status: 400 });
      const latest = await usersRepository.findByUsername(username);
      const verified = await verifyUserPassword(currentPassword, latest);
      if (!latest || latest.active === false || !verified) throw Object.assign(new Error("current password is incorrect"), { status: 401 });
      const hashedPassword = await hashPasswordString(newPassword);
      const updated = await usersRepository.changePassword({ username: latest.username, expectedCredential: latest.credential, expectedPassword: latest.password, hashedPassword });
      if (!updated) throw Object.assign(new Error("password changed in another session"), { status: 409 });
      return { user: serializeUser(updated), token: createSessionToken(updated) };
    },
    async logout(username) { await usersRepository.revokeSessions(username); },
  };
}
