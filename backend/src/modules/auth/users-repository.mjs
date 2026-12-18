export function createUsersRepository(collection) {
  return {
    findByUsername(username) {
      return collection.findOne({ username });
    },
    async recordActivity(user, force = false) {
      const now = new Date();
      if (!force && user.lastActiveAt instanceof Date && now.getTime() - user.lastActiveAt.getTime() < 60 * 60 * 1000) return true;
      const result = await collection.updateOne(
        { _id: user._id, active: { $ne: false }, sessionVersion: user.sessionVersion ?? null, sessionEpoch: user.sessionEpoch ?? null },
        { $max: { lastActiveAt: now } },
      );
      return result.matchedCount === 1;
    },
    async revokeSessions(username) {
      const result = await collection.updateOne(
        { username },
        { $inc: { sessionVersion: 1 }, $set: { updatedAt: new Date() } },
      );
      return result.matchedCount > 0;
    },
    upgradeLegacyCredential({ username, expectedPassword, hashedPassword }) {
      return collection.findOneAndUpdate(
        { username, password: expectedPassword, credential: { $exists: false }, active: { $ne: false } },
        { $set: { password: hashedPassword, updatedAt: new Date() } },
        { returnDocument: "after", includeResultMetadata: false },
      );
    },

  };
}
