import { createReadStream } from "node:fs";
import { writeFile } from "node:fs/promises";
import { createInterface } from "node:readline";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { targetConfig } from "../../backend/src/modules/assets/target.mjs";

const { bucket } = targetConfig();
const [, , file, extractRecords] = process.argv;
const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const entries = [];
let records, trailer;
for await (const line of createInterface({ input: createReadStream(file) })) {
  assert(!trailer);
  const part = JSON.parse(line);
  if (part.records) {
    assert(!records);
    records = part.records;
    assert.equal(digest(JSON.stringify(records.collections)), records.sha256);
  } else if (part.manifest) trailer = part;
  else entries.push({ path: part.path, sha256: digest(Buffer.from(part.data,"base64")) });
}
assert.equal(trailer?.bucket, bucket);
assert.deepEqual(trailer.manifest, entries);
assert.equal(trailer.database, records?.sha256 || null);
if (extractRecords && records) await writeFile(extractRecords, JSON.stringify(records), { mode: 0o600, flag: "wx" });
console.log({ bucket, verified: entries.length, database: Boolean(records) });
