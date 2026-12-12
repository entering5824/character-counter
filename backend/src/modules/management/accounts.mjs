import { serializeUser } from "../auth/sessions.mjs";
import { hashPasswordString } from "../auth/passwords.mjs";

const error = (status, message) => Object.assign(new Error(message), { status });

export function createAccountsService({ repository }) {
  return {
    async create(payload) {
      const username = typeof payload?.username === "string" ? payload.username.trim() : "";
      const password = payload?.password;
      const role = payload?.role ?? "user";
      if (!/^[a-zA-Z0-9_.-]{3,80}$/.test(username) || typeof password !== "string" || password.length < 8 || password.length > 500 || !["admin", "user"].includes(role)) throw error(400, "invalid account data");
      const now = new Date();
      const user = { username, password: await hashPasswordString(password), role, active: true, sessionVersion: 0, createdAt: now, updatedAt: now };
      try { const id = await repository.insert(user); return { user: serializeUser({ ...user, _id: id }) }; }
      catch (failure) { if (failure.code === 11000) throw error(409, "username already exists"); throw failure; }
    },
    async list() {
      const users = await repository.list();
      return { users: users.map(serializeUser) };
    },
    async resetPassword(actor, username, payload) {
      if (typeof username !== "string" || !username.trim() || username.length > 80 || typeof payload?.password !== "string" || payload.password.length < 8 || payload.password.length > 500) throw error(400, "invalid password reset");
      if (username === actor) throw error(400, "cannot reset the current account from this screen");
      const hashedPassword = await hashPasswordString(payload.password);
      const user = await repository.resetPassword(username, hashedPassword);
      if (!user) throw error(404, "user not found");
      return { user: serializeUser(user) };
    },
    async update(actor, username, payload) {
      if (typeof username !== "string" || !username.trim() || username.length > 80 || !payload || typeof payload !== "object" || Array.isArray(payload)) throw error(400, "invalid account update");
      if (payload.role !== undefined && !["admin", "user"].includes(payload.role)) throw error(400, "invalid role");
      if (payload.active !== undefined && typeof payload.active !== "boolean") throw error(400, "invalid account status");
      if (payload.status !== undefined && !["active", "suspended"].includes(payload.status)) throw error(400, "invalid account status");
      if (payload.status !== undefined && payload.active !== undefined && payload.active !== (payload.status === "active")) throw error(400, "conflicting account status");
      const patch = {};
      if (payload.role !== undefined) patch.role = payload.role;
      if (payload.active !== undefined || payload.status !== undefined) patch.active = payload.status !== undefined ? payload.status === "active" : payload.active;
      if (!Object.keys(patch).length) throw error(400, "no account changes supplied");
      if (username === actor && (patch.role === "user" || patch.active === false)) throw error(400, "you cannot demote or suspend your own account");
      const user = await repository.update(username, patch);
      if (!user) throw error(404, "user not found");
      return { user: serializeUser(user) };
    },
  };
}

export function createAccountsRepository(db) {
  const collection = db.collection("users");
  return {
    async insert(user) { return (await collection.insertOne(user)).insertedId; },
    list: () => collection.find({}, { projection: { password: 0, credential: 0 } }).sort({ username: 1 }).toArray(),
    update: (username, patch) => collection.findOneAndUpdate({ username }, { $set: { ...patch, updatedAt: new Date() }, $inc: { sessionVersion: 1 } }, { returnDocument: "after", includeResultMetadata: false, projection: { password: 0, credential: 0 } }),
    resetPassword: (username, hashedPassword) => collection.findOneAndUpdate({ username }, { $set: { password: hashedPassword, updatedAt: new Date() }, $unset: { credential: "" }, $inc: { sessionVersion: 1 } }, { returnDocument: "after", includeResultMetadata: false, projection: { password: 0, credential: 0 } }),
  };
}
