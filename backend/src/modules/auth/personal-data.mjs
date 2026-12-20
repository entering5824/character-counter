import { verifyPassword } from "./passwords.mjs";
import { serializeUser } from "./sessions.mjs";

const fail = (status, message) => { throw Object.assign(Error(message), { status }); };
const fields = {
  scores: ["game", "counterId", "summary", "characterScores", "equipmentScores", "customCounters", "history", "revision", "createdAt", "updatedAt"],
  pull_events: ["game", "counterId", "pool", "entity", "entities", "kind", "reason", "delta", "timestamp", "importedAt", "revision", "sequence"],
  mutation_receipts: ["game", "counterId", "clientMutationId", "revision", "expiresAt"],
};

export function createPersonalData(db, client) {
  const users = db.collection("users");
  const characters = db.collection("characters");
  const transaction = fn => client.withSession(session => session.withTransaction(() => fn(session), {
    readConcern: { level: "snapshot" }, writeConcern: { w: "majority" },
  }));
  // Never match a reusable username when disclosing or deleting private data.
  const owned = account => ({ userId: { $in: [account._id, String(account._id)] } });
  function identity(user) {
    return { _id: user._id, active: { $ne: false }, sessionEpoch: user.sessionEpoch ?? null, sessionVersion: user.sessionVersion ?? null };
  }
  return {
    exportData(user) {
      return transaction(async session => {
        const current = await users.findOne(identity(user), { session });
        if (!current) fail(401, "session expired");
        const result = { exportedAt: new Date(), account: serializeUser(current), lastActiveAt: current.lastActiveAt ?? null };
        for (const [name, keys] of Object.entries(fields)) {
          const projection = { _id: 0, ...Object.fromEntries(keys.map(key => [key, 1])) };
          result[name] = await db.collection(name).find(owned(current), { session, projection }).toArray();
        }
        result.rosterEdits = await characters.find({ rosterUpdatedBy: current.username },
          { session, projection: { _id: 0, game: 1, slug: 1, rosterUpdatedAt: 1 } }).toArray();
        return result;
      });
    },
    async remove(user, input) {
      if (input?.username !== user.username || input?.confirm !== "DELETE") fail(400, "confirmation required");
      if (!await verifyPassword(input.password, user.credential ?? user.password)) fail(403, "incorrect password");
      await transaction(async session => {
        const current = await users.findOne(identity(user), { session });
        if (!current || current.username !== user.username || current.role !== user.role) fail(409, "account changed");
        if (serializeUser(current).privateControl) {
          const admins = await users.find({ role: "admin", active: { $ne: false }, _id: { $ne: current._id } }, { session }).toArray();
          const replacement = admins.find(admin => serializeUser(admin).privateControl);
          if (!replacement) fail(409, "last administrator");
          // Serialize concurrent administrator removals against the remaining account.
          await users.updateOne({ _id: replacement._id }, { $currentDate: { updatedAt: true } }, { session });
        }
        const deleted = await users.deleteOne({
          ...identity(current), password: user.password ?? null, credential: user.credential ?? null,
        }, { session });
        if (!deleted.deletedCount) fail(409, "account changed");
        for (const name of Object.keys(fields)) {
          await db.collection(name).deleteMany(owned(current), { session });
        }
        await characters.updateMany({ rosterUpdatedBy: current.username }, { $unset: { rosterUpdatedBy: "" } }, { session });
      });
    },
  };
}
