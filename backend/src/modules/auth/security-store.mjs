import { createHash } from "node:crypto";
import { isIP } from "node:net";

export function clientBucket(address) {
  let ip = String(address || "unknown").toLowerCase().split("%")[0];
  if (ip.startsWith("::ffff:") && isIP(ip.slice(7)) === 4) return ip.slice(7);
  if (isIP(ip) !== 6) return isIP(ip) === 4 ? ip : "unknown";
  // Group an IPv6 /64 so changing a privacy address does not bypass the limit.
  const [left, right = ""] = ip.split("::");
  const lhs = left ? left.split(":") : [];
  const rhs = right ? right.split(":") : [];
  const parts = ip.includes("::") ? [...lhs, ...Array(8 - lhs.length - rhs.length).fill("0"), ...rhs] : lhs;
  if (parts.length !== 8 || parts.some((p) => !/^[0-9a-f]{1,4}$/.test(p))) return "unknown";
  return `${parts.slice(0, 4).map((p) => p.padStart(4, "0")).join(":")}::/64`;
}

const digest = (value) => createHash("sha256").update(value).digest("hex");

// Login checks the IP first so blocked retries cannot consume global capacity.
// Keep account and token keys behind the global limit.
export function createSecurityStore(collection, { now = Date.now } = {}) {
  return {
    async charge(scope, subject, limit, windowMs) {
      const time = now();
      const end = (Math.floor(time / windowMs) + 1) * windowMs;
      const id = `rate:${scope}:${end}:${digest(subject)}`;
      const update = { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(end + windowMs) } };
      const options = { upsert: true, returnDocument: "after", includeResultMetadata: false, maxTimeMS: 2000 };
      let doc;
      try { doc = await collection.findOneAndUpdate({ _id: id }, update, options); }
      catch (error) {
        if (error?.code !== 11000) throw error;
        doc = await collection.findOneAndUpdate({ _id: id }, { $inc: { count: 1 } }, { ...options, upsert: false });
        if (!doc) throw new Error("security rate bucket unavailable");
      }
      return {
        allowed: doc.count <= limit, count: doc.count, retryAfter: Math.max(1, Math.ceil((end - time) / 1000)),
        // Release the original window even if verification crossed a boundary.
        release: () => collection.updateOne(
          { _id: id, count: { $gt: 0 } }, { $inc: { count: -1 } }, { maxTimeMS: 2000 },
        ),
      };
    },
    async claimToken(token) {
      const time = now();
      // A token is valid for at most five minutes; retain its digest for ten.
      // Refuse even stale documents until TTL removes them: conservative and
      // independent of the TTL monitor's eventual deletion schedule.
      try { await collection.insertOne({ _id: `token:${digest(token)}`, expiresAt: new Date(time + 600000) }); return true; }
      catch (error) { if (error?.code === 11000) return false; throw error; }
    },
  };
}
