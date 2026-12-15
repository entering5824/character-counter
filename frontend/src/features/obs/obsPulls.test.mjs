import test from "node:test";
import assert from "node:assert/strict";
import { getVisiblePulls, multiPullWidth } from "./obsPulls.js";

for (const game of ["gi", "hsr", "zzz", "ww"]) {
  test(`${game}: independently hide and reveal double/triple`, () => {
    const keys = scores => getVisiblePulls(game, scores).map(field => field.key);
    assert.deepEqual(keys({}), []);
    assert.deepEqual(keys({ noDoi: 0, noBa: 0 }), []);
    assert.deepEqual(keys({ noDoi: 1, noBa: 0 }), ["noDoi"]);
    assert.deepEqual(keys({ noDoi: 0, noBa: 1 }), ["noBa"]);
    assert.deepEqual(keys({ noDoi: 2, noBa: 3 }), ["noDoi", "noBa"]);
    assert.deepEqual(keys({ noDoi: -1, noBa: 0.5 }), []);
    assert.deepEqual(keys({ blas: 1 }), game === "gi" ? ["blas"] : []);
    assert.deepEqual(keys({ noDoi: 0, noBa: 0, blas: 0 }), []);
  });
}
test("width follows active fields", () => {
  assert.deepEqual([0, 1, 2, 3].map(multiPullWidth), [0, 235, 470, 470]);
});
