export function createUsersRepository(collection) {
  return {
    findByUsername(username) {
      return collection.findOne({ username });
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
    changePassword({ username, expectedCredential, expectedPassword, hashedPassword }) {
      return collection.findOneAndUpdate(
        { username, active: { $ne: false }, ...(expectedCredential ? { credential: expectedCredential } : { credential: { $exists: false }, password: expectedPassword }) },
        { $set: { password: hashedPassword, updatedAt: new Date() }, $unset: { credential: "" }, $inc: { sessionVersion: 1 } },
        { returnDocument: "after", includeResultMetadata: false },
      );
    },
  };
}
