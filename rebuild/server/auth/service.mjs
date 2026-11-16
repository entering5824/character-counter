import { hashPasswordString, isPasswordHashString, verifyLegacyPassword, verifyPassword } from "./passwords.mjs";

function invalidCredentials() {
  return Object.assign(new Error("invalid credentials"), { status: 401 });
}

// The repository must atomically replace the exact legacy password it read.
// Concurrent password changes must never authorize a session for the old value.
export function createAuthenticationService({ users, issueSession, serializeUser }) {
  return {
    async login(input) {
      const username = typeof input?.username === "string" ? input.username.trim() : "";
      const password = input?.password;
      if (!username || username.length > 80 || typeof password !== "string" || !password.length || password.length > 500) {
        throw Object.assign(new Error("invalid login input"), { status: 400 });
      }
      let user = await users.findByUsername(username);
      if (!user || user.active === false) throw invalidCredentials();
      if (user.credential || isPasswordHashString(user.password)) {
        if (!await verifyPassword(password, user.credential || user.password)) throw invalidCredentials();
      } else {
        if (!verifyLegacyPassword(password, user.password)) throw invalidCredentials();
        const hashedPassword = await hashPasswordString(password);
        const expectedPassword = user.password;
        try {
          user = await users.upgradeLegacyCredential({ username, expectedPassword, hashedPassword });
        } catch (error) {
          // Keep login available if the database validator rejects the
          // versioned password string; re-read and verify the current record.
          if (error?.code !== 121) throw error;
          user = await users.findByUsername(username);
          if (!user || user.active === false) throw invalidCredentials();
          const stillValid = user.credential || isPasswordHashString(user.password)
            ? await verifyPassword(password, user.credential || user.password)
            : verifyLegacyPassword(password, user.password);
          if (!stillValid) throw invalidCredentials();
        }
        // Another successful login may have completed the same migration. A
        // fresh read and verification distinguishes that from a password reset.
        if (!user) {
          user = await users.findByUsername(username);
          if (!user || user.active === false || !(user.credential || isPasswordHashString(user.password)) || !await verifyPassword(password, user.credential || user.password)) throw invalidCredentials();
        }
        if (user.active === false) throw invalidCredentials();
      }
      return { user: serializeUser(user), token: await issueSession(user) };
    },
    async changePassword(user, input) {
      const currentPassword = input?.currentPassword;
      const newPassword = input?.newPassword;
      if (typeof currentPassword !== "string" || !currentPassword.length || currentPassword.length > 500 || typeof newPassword !== "string" || newPassword.length < 8 || newPassword.length > 500) throw Object.assign(new Error("invalid password change"), { status: 400 });
      const latest = await users.findByUsername(user.username);
      const currentCredential = latest?.credential || (isPasswordHashString(latest?.password) ? latest.password : null);
      if (!latest || latest.active === false || (currentCredential ? !await verifyPassword(currentPassword, currentCredential) : !await verifyLegacyPassword(currentPassword, latest.password))) throw Object.assign(new Error("current password is incorrect"), { status: 401 });
      const hashedPassword = await hashPasswordString(newPassword);
      const updated = await users.changePassword({ username: latest.username, expectedCredential: latest.credential, expectedPassword: latest.password, hashedPassword });
      if (!updated) throw Object.assign(new Error("password changed in another session"), { status: 409 });
      return { user: serializeUser(updated), token: await issueSession(updated) };
    },
  };
}
