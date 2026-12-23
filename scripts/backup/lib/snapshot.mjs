import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { open, readFile } from "node:fs/promises";
import { createInterface } from "node:readline";
import { BSON } from "mongodb";

export async function exportCursor(filename, cursor, visit) {
  const output = await open(filename, "w", 0o600);
  const hash = createHash("sha256");
  let count = 0;
  let buffer = "[\n";
  async function flush() {
    hash.update(buffer);
    await output.writeFile(buffer);
    buffer = "";
  }
  try {
    for await (const doc of cursor) {
      visit(doc);
      if (count++) buffer += ",\n";
      buffer += BSON.EJSON.stringify(doc, { relaxed: false });
      if (buffer.length >= 262144) await flush();
    }
    buffer += "\n]";
    await flush();
    return { count, sha256: hash.digest("hex"), layout: "lines" };
  } finally { await output.close(); }
}

export async function* readSnapshot(filename, entry) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(filename)) hash.update(chunk);
  if (hash.digest("hex") !== entry.sha256) throw Error("Snapshot checksum mismatch");
  let count = 0;
  if (entry.layout === "lines") {
    const input = createReadStream(filename);
    try {
      for await (const line of createInterface({ input })) {
        if (!line || line === "[" || line === "]") continue;
        count++;
        yield BSON.EJSON.parse(line.replace(/,$/, ""), { relaxed: false });
      }
    } finally { input.destroy(); }
  } else {
    const docs = BSON.EJSON.parse(await readFile(filename, "utf8"), { relaxed: false });
    count = docs.length;
    yield* docs;
  }
  if (count !== entry.count) throw Error("Snapshot count mismatch");
}
