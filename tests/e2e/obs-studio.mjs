import {preview} from "vite";
import assert from "node:assert/strict";
import {launchBrowser,build} from "../support/browser.mjs";
import {presets,modules,locales,studioPath} from "../../frontend/src/features/obs/core/studio.js";
const server=await preview({build,configFile:"frontend/vite.config.js",preview:{host:"127.0.0.1",port:0}});
const origin=new URL(server.resolvedUrls.local[0]).origin;
const browser=await launchBrowser();
const errors=[];
let count=0;
try{
 await Promise.all(["gi","hsr","zzz","ww"].map(async(game,i)=>{
  const page=await browser.newPage({viewport:{width:[1920,480,900,360][i],height:[1080,900,350,640][i]}});
  page.on("pageerror",e=>{errors.push(e.message);console.log(e.message);});
  page.setDefaultTimeout(7000);
  const limited=Array.from({length:7},(_,j)=>({slug:"item-"+j,name:"Long character name ".repeat(4),pool:"limited",rarity:5,equipment:{slug:"gear-"+j,name:"Weapon",names:{ja:"装備"}}}));
  limited[1].equipment.slug=limited[0].equipment.slug;
  const standard=[{slug:"regular",name:"Standard",pool:"standard",rarity:5}];
  await page.route("**/api/**",r=>{
    const path=new URL(r.request().url()).pathname;
    if(path==="/api/characters")return r.fulfill({json:{limited,standard}});
    if(path==="/api/state")return r.fulfill({json:{main:{selected:[...limited,...standard].map(x=>x.slug),scores:{win:99999,lose:1,"item-0":99999,"eq:gear-0":99999,noDoi:3,noBa:2,"custom:qa:X3":5}}}});
    return r.abort();
  });
  await page.goto(origin+"/obs/"+game+"?v=2&owner=qa");
  await page.locator(".studio-source svg.obs-widget").waitFor();
  assert.equal(await page.locator('[data-stat="rate"]').textContent(),"99.9%");
  const labels=await page.locator("[data-obs-role=stat-label]").allTextContents();
  assert.ok(labels.includes("X3")&&labels.includes("X3 ★"));
  assert.equal(new Set(labels).size,labels.length);
  for(const lang of locales)for(const kind of [...presets,...modules]){
    const path=studioPath(game,"qa",{lang,layout:kind,module:kind,names:1});
    await page.evaluate(path=>{history.pushState({},"",path);window.dispatchEvent(new PopStateEvent("popstate"));},path);
    await page.locator('svg[data-layout="'+kind+'"]').waitFor();
    const valid=await page.locator(".studio-source > svg").evaluate(svg=>{
      const rect=svg.getBoundingClientRect();
      return rect.width>0&&rect.height>0&&rect.width<=innerWidth+1&&rect.height<=innerHeight+1&&!svg.outerHTML.includes("NaN");
    });
    assert.ok(valid,path);
    count++;
  }
  for(const badge of [70,100,110]){
    const path=studioPath(game,"qa",{module:"weapons",item:"gear-0",badge});
    await page.evaluate(path=>{history.pushState({},"",path);window.dispatchEvent(new PopStateEvent("popstate"));},path);
    await page.locator(".studio-weapon [data-badge-size] text").waitFor();
    const margins=await page.locator(".studio-weapon > svg").first().evaluate(async svg=>{
      await document.fonts.ready;
      if(!(svg instanceof SVGSVGElement)||!(svg.parentElement instanceof SVGGraphicsElement))throw new Error("Missing weapon bounds");
      const matrix=svg.parentElement.getScreenCTM();
      const start=new DOMPoint(5,5).matrixTransform(matrix);
      const end=new DOMPoint(5+svg.width.baseVal.value,5+svg.height.baseVal.value).matrixTransform(matrix);
      const text=svg.querySelector("[data-badge-size] text").getBoundingClientRect();
      return [text.left-start.x,text.top-start.y,end.x-text.right,end.y-text.bottom].map(Math.round);
    });
    console.log(game,badge,margins);
    assert.ok(margins.every(n=>n>=-1),path+" margins "+margins);
  }
  for(const [module,item,selector] of [["weapons","gear-0","[data-equipment]"],["limited","item-0",".obs-limited"],["custom","qa","[data-stat]"]]){
    await page.goto(origin+studioPath(game,"qa",{module,item}));
    await page.locator(".studio-source "+selector).first().waitFor();
    assert.equal(await page.locator(".studio-source "+selector).count(),1);
    if(module==="weapons")assert.equal(await page.locator(".obs-limited").count(),0);
  }
  await page.goto(origin+studioPath(game,"qa",{layout:"centered",names:1,weaponNames:1,lang:"ja"}));
  await page.locator(".obs-summary").first().waitFor();
  const offset=await page.locator(".obs-widget").evaluate(el=>{
    const center=element=>{const box=element.getBoundingClientRect();return box.x+box.width/2;};
    return Math.abs(center(el)-center(el.querySelector(".obs-summary").parentElement.parentElement));
  });
  assert.ok(offset<5,game+" offset "+offset);
  assert.equal(await page.locator(".compact-pair").first().locator(":scope > text").count(),2);
  assert.equal(await page.locator(".compact-pair").first().locator(":scope > text > title").last().textContent(),"装備");
  await page.goto(origin+"/obs/"+game+"?v=2&owner=qa&owner=other");
  await page.locator('[data-ui-state="error"]').waitFor({state:"attached"});
  await page.goto(origin+studioPath(game,"qa",{module:"limited",item:"not-in-roster"}));
  await page.locator(".obs-state").waitFor({state:"detached"});
  assert.equal(await page.locator(".studio-source").count(),0);
  console.log(game,"105 + individual sources");
 }));
 const scene=await browser.newContext();
 let calls=0,wins=5,losses=1,triples=0,offline=false;
 await scene.addInitScript(()=>{
   const bus=new EventTarget();
   Reflect.set(window,"streamBus",bus);
   Reflect.set(window,"EventSource",class{addEventListener(type,fn){bus.addEventListener(type,fn);}close(){}});
   const animate=Element.prototype.animate;
   document.documentElement?.removeAttribute("data-bursts");
   Element.prototype.animate=function(frames,options){
     if(options?.duration===1100)document.documentElement.dataset.bursts=String(1+Number(document.documentElement.dataset.bursts||0));
     return animate.call(this,frames,options);
   };
 });
 await scene.route("**/api/**",r=>{
   const path=new URL(r.request().url()).pathname;
   if(path==="/api/characters")return r.fulfill({json:{limited:[{slug:"hero",name:"Hero",rarity:5,pool:"limited",equipment:{slug:"gear",name:"Gear"}}],standard:[{slug:"other",name:"Other",rarity:5,pool:"standard"}]}});
   if(path==="/api/state"){
     calls++;
     return r.fulfill({json:offline?{}:{main:{selected:["hero","other"],scores:{win:wins,lose:losses,noBa:triples,hero:wins,"eq:gear":wins,noDoi:2}}}});
   }
   return r.abort();
 });
 const pages=await Promise.all(modules.map(async module=>{
   const p=await scene.newPage();
   p.setDefaultTimeout(10000);
   p.on("pageerror",e=>errors.push(e.message));
   await p.goto(origin+studioPath("gi","qa",{module}));
   await p.locator(".studio-source svg.obs-widget").waitFor();
   return p;
 }));
 const broadcast=type=>Promise.all(pages.map(p=>p.evaluate(name=>Reflect.get(window,"streamBus").dispatchEvent(new Event(name)),type)));
 const effects=pages[modules.indexOf("effects")];
 const bursts=()=>effects.locator("html").getAttribute("data-bursts");
 assert.equal(await bursts(),null);
 await broadcast("ready");
 await effects.waitForTimeout(500);
 const start=calls;
 wins++;
 await broadcast("changed");
 await effects.waitForSelector("html[data-bursts='1']",{state:"attached"});
 await pages[0].waitForFunction(()=>document.querySelector('[data-stat="win"]')?.textContent==="6");
 await effects.waitForTimeout(300);
 console.log("Six concurrent modules, state reads per change",calls-start);
 await broadcast("changed");
 await effects.waitForTimeout(300);
 assert.equal(await bursts(),"1");
 offline=true;
 await broadcast("changed");
 await Promise.all(pages.map(p=>p.locator('[data-connection-state="stale"]').waitFor()));
 offline=false;
 wins++;
 await broadcast("changed");
 await Promise.all(pages.map(p=>p.locator('[data-connection-state="live"]').waitFor()));
 assert.equal(await bursts(),"1");
 await effects.waitForSelector('[data-connection-state="live"]');
 wins--;
 losses++;
 await broadcast("changed");
 await pages[0].waitForFunction(()=>document.querySelector('[data-stat="lose"]')?.textContent==="2");
 await effects.waitForTimeout(350);
 assert.equal(await bursts(),"1","score correction triggered a burst");
 triples++;
 await broadcast("changed");
 await effects.waitForSelector("html[data-bursts='2']",{state:"attached"});
 await effects.reload();
 await effects.locator(".studio-source").waitFor();
 assert.equal(await bursts(),null);
 const retry=await scene.newPage();
 let failures=0;
 await retry.route("**/api/characters**",route=>failures++===0?route.fulfill({status:503,json:{}}):route.fallback());
 await retry.goto(origin+studioPath("gi","retry",{module:"summary",statsMask:1,clean:1}));
 await retry.locator('[data-stat="win"]').waitFor({timeout:15000});
 assert.ok(failures>=2);
 assert.equal(await retry.locator("[data-stat]").count(),1);
 await scene.close();
 assert.deepEqual(errors,[]);
 console.log("PASS",count);
}finally{await browser.close();await server.close();}
