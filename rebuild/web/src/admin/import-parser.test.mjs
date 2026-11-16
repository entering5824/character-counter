import test from "node:test";
import assert from "node:assert/strict";
import { parseImportRows } from "./import-parser.js";

test("CSV and JSON preserve quoted values and reject malformed rows", () => {
  assert.deepEqual(parseImportRows('\uFEFFname,slug\n"A, B",a-b\n'), [{ name: "A, B", slug: "a-b" }]);
  assert.deepEqual(parseImportRows('[{"name":"Hero"}]'), [{ name: "Hero" }]);
  assert.throws(() => parseImportRows('name,slug\n"unfinished'), /chưa đóng/);
  assert.throws(() => parseImportRows("name,slug\nHero"), /không khớp/);
  assert.throws(() => parseImportRows("name,name\nA,B"), /tiêu đề/);
});
