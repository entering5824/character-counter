import { test } from "node:test";
import assert from "node:assert/strict";
import { bevelFramePath } from "../games/gi/giFrameGeometry.js";

const near = (a,b) => assert.ok(Math.abs(a-b)<1e-9, `${a} != ${b}`);
test("beveled edges have constant perpendicular inset across stat sizes", () => {
  for(const [width,height,cut,inset] of [[204,74,10,5],[204,54,10,5],[1429,108,22,8]]) {
    const frame={x:18,y:2,width,height,cut};
    const numbers=d=>d.match(/-?\d+(?:\.\d+)?/g).map(Number);
    const outer=numbers(bevelFramePath(frame));
    const inner=numbers(bevelFramePath(frame,inset));
    near(inner[1]-outer[1],inset);
    near(outer[3]-inner[3],inset);
    near(((inner[0]+inner[1])-(outer[0]+outer[1]))/Math.SQRT2,inset);
    near(((outer[2]-outer[1])-(inner[2]-inner[1]))/Math.SQRT2,inset);
  }
});
