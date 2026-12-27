import { randomUUID } from "node:crypto";
import { ObjectId } from "mongodb";
import { serializeUser } from "../auth/sessions.mjs";
import { hashPasswordString } from "../auth/passwords.mjs";

const error = (status, message) => Object.assign(new Error(message), { status });
const INACTIVE_BATCH_SIZE = 100;

export function createAccountsService({ repository, now = () => new Date() }) {
  // Authenticated requests refresh activity at most hourly. Allow an extra hour
  // so throttling cannot make an account eligible before 90 full days.
  const cutoff = () => new Date(now().getTime() - (90 * 24 + 1) * 60 * 60 * 1000);
  return {
    async create(payload) {
      const username = typeof payload?.username === "string" ? payload.username.trim() : "";
      const password = payload?.password;
      const role = payload?.role ?? "user";
      if (!/^[a-zA-Z0-9_.-]{3,80}$/.test(username) || typeof password !== "string" || password.length < 8 || password.length > 500 || !["admin", "user"].includes(role)) throw error(400, "invalid account data");
      const createdAt = now();
      const user = { username, password: await hashPasswordString(password), role, active: true, sessionVersion: 0, sessionEpoch: randomUUID(), createdAt, updatedAt: createdAt };
      try { const id = await repository.insert(user); return { user: serializeUser({ ...user, _id: id }) }; }
      catch (failure) { if (failure.code === 11000) throw error(409, "username already exists"); throw failure; }
    },
    async list() {
      const users = await repository.list();
      return { users: users.map(serializeUser) };
    },
    async previewInactive(actor) {
      const users = await repository.findInactive({ actor, cutoff: cutoff(), limit: INACTIVE_BATCH_SIZE + 1 });
      return {
        users: users.slice(0, INACTIVE_BATCH_SIZE).map(({ _id, username, createdAt, updatedAt, lastActiveAt }) => ({ id: String(_id), username, createdAt, updatedAt, lastActiveAt: lastActiveAt ?? null })),
        hasMore: users.length > INACTIVE_BATCH_SIZE,
      };
    },
    async deleteInactive(actor, payload) {
      const ids = payload?.ids;
      if (!Array.isArray(ids) || !ids.length || ids.length > INACTIVE_BATCH_SIZE || ids.some((id) => typeof id !== "string" || !/^[a-f0-9]{24}$/.test(id)) || new Set(ids).size !== ids.length) {
        throw error(400, "invalid inactive account selection");
      }
      const deleted = await repository.deleteInactive({ actor, cutoff: cutoff(), ids: ids.map((id) => new ObjectId(id)) });
      return { deleted, skipped: ids.length - deleted };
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
  async function inactiveFilter({ actor, cutoff, ids = undefined }) {
    const rosterEditors = await db.collection("characters").distinct("rosterUpdatedBy");
    return {
      _id: ids ? { $in: ids } : { $type: "objectId" },
      username: { $type: "string", $nin: [actor, /^hxrmtgenter$/i, ...rosterEditors] },
      role: "user",
      active: true,
      createdAt: { $lt: cutoff },
      updatedAt: { $lt: cutoff },
      $or: [{ lastActiveAt: { $lt: cutoff } }, { lastActiveAt: { $exists: false } }],
    };
  }

  function findWithoutScores(filter, limit) {
    return collection.aggregate([
      { $match: filter },
      { $sort: { createdAt: 1, _id: 1 } },
      { $project: { username: 1, createdAt: 1, updatedAt: 1, lastActiveAt: 1, ownerKeys: ["$_id", { $toString: "$_id" }, "$username"] } },
      { $lookup: { from: "scores", localField: "ownerKeys", foreignField: "userId", pipeline: [{ $limit: 1 }, { $project: { _id: 1 } }], as: "scores" } },
      { $match: { "scores.0": { $exists: false } } },
      { $limit: limit },
      { $unset: ["ownerKeys", "scores"] },
    ]).toArray();
  }

  return {
    async insert(user) { return (await collection.insertOne(user)).insertedId; },
    list: () => collection.find({}, { projection: { password: 0, credential: 0, recoveryHash: 0 } }).sort({ username: 1 }).toArray(),
    async findInactive({ actor, cutoff, limit }) {
      return findWithoutScores(await inactiveFilter({ actor, cutoff }), limit);
    },
    async deleteInactive({ actor, cutoff, ids }) {
      const filter = await inactiveFilter({ actor, cutoff, ids });
      const eligible = await findWithoutScores(filter, ids.length);
      if (!eligible.length) return 0;
      // Authentication updates lastActiveAt before any counter write. Apply
      // the age and role filters here too in case the account just returned.
      const result = await collection.deleteMany({ ...filter, _id: { $in: eligible.map((user) => user._id) } });
      return result.deletedCount;
    },
    update: (username, patch) => collection.findOneAndUpdate({ username }, { $set: { ...patch, updatedAt: new Date() }, $inc: { sessionVersion: 1 } }, { returnDocument: "after", includeResultMetadata: false, projection: { password: 0, credential: 0, recoveryHash: 0 } }),
    resetPassword: (username, hashedPassword) => collection.findOneAndUpdate({ username }, { $set: { password: hashedPassword, updatedAt: new Date() }, $unset: { recoveryHash: "", credential: "" }, $inc: { sessionVersion: 1 } }, { returnDocument: "after", includeResultMetadata: false, projection: { password: 0, credential: 0, recoveryHash: 0 } }),
  };
}
