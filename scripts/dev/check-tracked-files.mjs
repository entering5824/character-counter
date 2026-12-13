import { execFileSync } from "node:child_process";

// Ignore rules do not protect files that were already staged or tracked.
const tracked = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" }).split("\0");
const forbidden = /(^|\/)(?:\.env(?!\.example$)(?:\..*)?|\.backups\.local|backups|artifacts|dist(?:-rebuild)?|node_modules|coverage|test-results|playwright-report|plan\.json|records\.json)(?:\/|$)|\.(?:bson|ndjson|log|zip|pem|key|pfx|bak)$/i;
const found = tracked.filter(path => forbidden.test(path));
if (found.length) {
  console.error("Review tracked local files:", found);
  process.exitCode = 1;
}
