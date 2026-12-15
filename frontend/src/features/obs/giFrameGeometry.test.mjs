import { test } from "node:test";
import assert from "node:assert/strict";
import { archPath, archShoulder, bevelFramePath, mirroredCorners } from "./giFrameGeometry.js";

const near = (a,b) => assert.ok(Math.abs(a-b)<1e-9, `${a} != ${b}`);
const arch = {cx:72,cy:72,radius:66,bottom:132};

test("arch inset preserves the center and parallel vertical sides", () => {
  assert.equal(archPath(arch), "M6 132V72A66 66 0 0 1 138 72V132Z");
  assert.equal(archPath(arch,4), "M10 128V72A62 62 0 0 1 134 72V128Z");
});

test("shoulder ornaments lie on symmetric inset arcs with tangent rotation", () => {
  const a=archShoulder(arch,-1,10), b=archShoulder(arch,1,10);
  near(a.x+b.x,2*arch.cx);
  near(a.y,b.y);
  near(Math.hypot(a.x-arch.cx,a.y-arch.cy),56);
  near(Math.hypot(b.x-arch.cx,b.y-arch.cy),56);
  assert.equal(a.angle,-45);
  assert.equal(b.angle,45);
});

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

test("equipment corners are four exact reflections in actual frame dimensions", () => {
  assert.deepEqual(mirroredCorners({x:1,y:1,width:98,height:109}),[
    {x:1,y:1,sx:1,sy:1},{x:1,y:110,sx:1,sy:-1},
    {x:99,y:1,sx:-1,sy:1},{x:99,y:110,sx:-1,sy:-1},
  ]);
});
