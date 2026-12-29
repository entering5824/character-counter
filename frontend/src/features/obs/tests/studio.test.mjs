import test from "node:test";
import assert from "node:assert/strict";
import {normalize,studioPath,presets,modules,locales,flags,ranges,studioScaleMin,displayScale,sourceScale} from "../core/studio.js";
import {describe,label} from "../core/studioText.js";

test("Studio validates URL fields and never forwards credentials",()=>{
 const raw={layout:"constructor",module:"__proto__",scale:"NaN",gap:500,columns:0,item:"<script>",token:"private",lang:"xx",animate:"no"};
 const config=normalize(raw);
 assert.equal(config.layout,"compact");
 assert.equal(config.module,"");
 assert.equal(config.item,"");
 assert.equal(config.gap,48);
 assert.equal(config.columns,1);
 assert.equal(config.scale,100);
 assert.equal(config.animate,1);
 assert.equal(config.lang,"en");
 const url=new URL(studioPath("gi","a&b",raw),"https://example.org");
 assert.equal(url.searchParams.get("owner"),"a&b");
 assert.equal(url.searchParams.has("token"),false);
});
test("364 canonical source URLs round-trip in all locales",()=>{
 for(const game of ["gi","hsr","zzz","ww"])for(const lang of locales){
  for(const entry of [...presets,...modules]){
   const config=normalize({layout:entry,module:entry,lang,zero:1,luck:0,opacity:13});
   const url=new URL(studioPath(game,"demo",config),"https://example.org");
   assert.deepEqual(normalize(Object.fromEntries(url.searchParams)),config);
   assert.ok(describe(lang,entry));
  }
  for(const key of [...presets,...modules,...flags,...Object.keys(ranges)])assert.ok(label(lang,key));
 }
});

import {validStudioQuery,winPercent,outcome,dimensions} from "../core/studio.js";
import {simulate} from "../core/studioSimulation.js";
import {mergeStudio} from "../core/studioProfiles.js";

test("invalid source selectors never expand a module or silently reset its filter",()=>{
  for(const query of ["module=limite","module=limited&item=bad+id","module=effects&item=abc","layout=broken","module=limited&module=weapons","item=hero"])
    assert.equal(validStudioQuery(new URLSearchParams(query)),false);
  assert.ok(validStudioQuery(new URLSearchParams("layout=minimal&item=hero")));
  assert.ok(validStudioQuery(new URLSearchParams("module=limited&item=hero")));
});
test("rate endpoints are exclusive and correction events stay quiet",()=>{
  assert.equal(winPercent(200,1),99.5);
  assert.equal(winPercent(99999,1),99.9);
  assert.equal(winPercent(1,99999),.1);
  assert.equal(winPercent(0,0),null);
  assert.equal(winPercent(1,0),100);
  assert.equal(winPercent(0,1),0);
  assert.equal(outcome({win:4,lose:1},{win:3,lose:2}),null);
  assert.equal(outcome({}, {noBa:1}).name,"X3");
  assert.equal(outcome({win:2},{win:6,lose:3}).amount,7);
  assert.equal(outcome({}, {"custom:a:QA":2}).amount,2);
  assert.equal(outcome({}, {hero:2}),null);
  assert.deepEqual(dimensions({w:10.4,h:20.1},75),[21,28]);
});
test("simulation respects filters, bounds, roster size and independent counters",()=>{
  const limited=[{slug:"a"},{slug:"b"}];
  const base={limited,standard:[],scores:{win:5,lose:1,"custom:q:QA":0,noBa:2},resolveEquipment:i=>({id:i.slug+"-gear"})};
  const run=(type,config={},state=base)=>simulate(state,type,limited,normalize(config));
  assert.equal(run("+",{module:"limited",item:"b"}).scores.b,1);
  assert.equal(run("gear+",{module:"weapons",item:"b-gear"}).scores["eq:b-gear"],1);
  assert.equal(run("X2").scores.win,5);
  assert.equal(run("X2").scores.noDoi,1);
  assert.equal(run("limited").limited.length,2);
  assert.equal(run("win",{},run("empty")).scores.win,1);
  const large=run("large");
  for(const key of ["win","noBa","blas","custom:q:QA","eq:b-gear"])assert.equal(large.scores[key],99999);
  assert.equal(run("win",{},large).scores.win,99999);
  assert.equal(base.scores.win,5);
});
test("switching layout preserves other tabs' profiles",()=>{
  const first={current:"compact",profiles:{compact:normalize()}};
  const latest={...first,profiles:{...first.profiles,grid:normalize({scale:77})}};
  assert.equal(mergeStudio(first,{...first,current:"split"},latest).profiles.grid.scale,77);
});


test("Studio size 100 uses the previous maximum without resizing existing sources",()=>{
  assert.equal(sourceScale(100),150);
  assert.equal(sourceScale(studioScaleMin),40);
  assert.equal(displayScale(normalize().scale),67);
  assert.equal(sourceScale(67),100);
  for(let n=studioScaleMin;n<=100;n++) assert.equal(displayScale(sourceScale(n)),n);
  const url=new URL(studioPath("zzz","alice",{scale:sourceScale(100)}),"https://example.org");
  assert.equal(url.searchParams.get("scale"),"150");
});

test("only the seven approved presets appear and legacy URLs retain a paired roster",()=>{
  assert.deepEqual(presets,["compact","compact-limited","compact-columns","horizontal","vertical","focus","minimal"]);
  assert.deepEqual(presets.map(key=>label("en",key)),["Full","Limited Only","Two Columns","Horizontal Strip","Sidebar","Character Focus","Minimal HUD"]);
  assert.equal(modules.length,6);
  for(const layout of ["grid","centered","split"]){
    assert.ok(validStudioQuery(new URLSearchParams({layout,names:"1",weaponNames:"1"})));
    assert.equal(normalize({layout}).layout,"compact");
    assert.doesNotMatch(studioPath("gi","sample",{layout,names:1,weaponNames:1}),/names/i);
  }
});
