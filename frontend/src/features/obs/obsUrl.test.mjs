import { test } from "node:test";
import assert from "node:assert/strict";
import { buildObsPath, readObsLayout, readObsScope } from "./obsUrl.js";

const scope = { owner: "demo user" };
for (const game of ["gi", "hsr", "zzz", "ww"]) {
  test(`${game}: existing layout URLs remain stable`, () => {
    assert.equal(buildObsPath(game, scope), `/obs/${game}?stats=1&engines=1&owner=demo+user`);
    assert.equal(buildObsPath(game, scope, { layout: "compact" }), `/obs/${game}?stats=1&engines=1&layout=compact&owner=demo+user`);
  });
  test(`${game}: limited-only layout preserves options and scope`, () => {
    const url = new URL(buildObsPath(game, scope, { layout: "compact-limited", stats: false, engines: false, animate: "light" }), "http://localhost");
    assert.equal(url.pathname, `/obs/${game}`);
    assert.deepEqual(readObsLayout(url.search), { compact: true, limitedOnly: true, columnar: false });
    assert.deepEqual(readObsScope(url.search), scope);
    assert.equal(url.searchParams.get("stats"), "0");
    assert.equal(url.searchParams.get("engines"), "0");
    assert.equal(url.searchParams.get("animate"), "light");
  });
}
test("only explicit limited-only layout hides standard", () => {
  for (const query of ["", "?layout=classic", "?layout=unknown"]) {
    assert.deepEqual(readObsLayout(query), { compact: false, limitedOnly: false, columnar: false });
  }
  assert.deepEqual(readObsLayout("?layout=compact"), { compact: true, limitedOnly: false, columnar: false });
});

for (const game of ["gi", "hsr", "zzz", "ww"]) {
  test(`${game}: columns select compact and hide standard`, () => {
    const url = new URL(buildObsPath(game, scope, {layout: "compact-columns", stats: false, engines: false, animate: "light"}), "http://localhost");
    assert.equal(url.pathname, `/obs/${game}`);
    assert.deepEqual(readObsLayout(url.search), {compact: true, limitedOnly: true, columnar: true});
    assert.deepEqual(readObsScope(url.search), scope);
    assert.equal(url.searchParams.get("stats"), "0");
    assert.equal(url.searchParams.get("engines"), "0");
    assert.equal(url.searchParams.get("animate"), "light");
  });
}
