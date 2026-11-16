import dns from "node:dns";

if (process.platform === "win32") {
  const servers = dns.getServers();
  const usesOnlyLocalResolver = servers.length === 0 || servers.every((server) => ["127.0.0.1", "::1"].includes(server));
  if (usesOnlyLocalResolver) dns.setServers(["8.8.8.8", "1.1.1.1"]);
}

if (process.env.LEGACY_BACKEND === "1") {
  await import("./index.mjs");
} else {
  process.env.REBUILD_BACKEND = "1";
  await import("../rebuild/server/start.mjs");
}
