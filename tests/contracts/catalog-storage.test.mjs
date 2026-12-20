import test from "node:test";
import assert from "node:assert/strict";
import { parseInput } from "../../backend/src/modules/catalog/admin-catalog.mjs";

test("admin catalog contract validates both portrait and signature storage paths", () => {
  const signatureWeapon = {slug:"gear",name:"Gear",imagePath:"gi/gear.png"};
  const valid = {name:"Unit",imagePath:"gi/unit.png",signatureWeapon};
  assert.deepEqual(parseInput(valid), valid);
  for (const imagePath of ["../private.png","gi/../x.png","/absolute.png","gi\\gear.png","gi//empty.png"]) {
    assert.throws(()=>parseInput({...valid,imagePath}), /invalid character data/);
    assert.throws(()=>parseInput({...valid,signatureWeapon:{...signatureWeapon,imagePath}}), /invalid character data/);
  }
});
