export function createUsersRepository(db) {
  const collection = db.collection("users");

  return {
    collection,
    findByUsername: (username, projection) => collection.findOne(
      { username: String(username ?? "").trim() },
      projection ? { projection } : undefined,
    ),
    upgradeLegacyCredential: ({ username, expectedPassword, hashedPassword }) => collection.findOneAndUpdate(
      { username, password: expectedPassword, credential: { $exists: false }, active: { $ne: false } },
      { $set: { password: hashedPassword, updatedAt: new Date() } },
      { returnDocument: "after", includeResultMetadata: false },
    ),
    changePassword: ({ username, expectedCredential, expectedPassword, hashedPassword }) => collection.findOneAndUpdate(
      { username, active: { $ne: false }, ...(expectedCredential ? { credential: expectedCredential } : { credential: { $exists: false }, password: expectedPassword }) },
      { $set: { password: hashedPassword, updatedAt: new Date() }, $unset: { credential: "" }, $inc: { sessionVersion: 1 } },
      { returnDocument: "after", includeResultMetadata: false },
    ),
    listSafe: (limit = 10000) => collection
      .find({}, { projection: { password: 0 } })
      .sort({ username: 1 })
      .limit(limit)
      .toArray(),
    insertUser: (user) => collection.insertOne(user),
    resetPassword: (username, hashedPassword) => collection.findOneAndUpdate(
      { username },
      { $set: { password: hashedPassword, updatedAt: new Date() }, $unset: { credential: "" }, $inc: { sessionVersion: 1 } },
      { returnDocument: "after", includeResultMetadata: false, projection: { password: 0, credential: 0 } },
    ),
    updateByUsername: (username, patch) => collection.findOneAndUpdate(
      { username },
      { $set: { ...patch, updatedAt: new Date() }, $inc: { sessionVersion: 1 } },
      {
        returnDocument: "after",
        includeResultMetadata: false,
        projection: { password: 0 },
      },
    ),
    revokeSessions: (username) => collection.findOneAndUpdate(
      { username },
      { $inc: { sessionVersion: 1 }, $set: { updatedAt: new Date() } },
      { returnDocument: "after", includeResultMetadata: false, projection: { password: 0 } },
    ),
  };
}
