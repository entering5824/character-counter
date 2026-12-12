import fs from 'node:fs'
import assert from 'node:assert/strict'
import process from 'node:process'
import { BSON } from 'mongodb'
import { chromium } from 'playwright'
import { createServer, preview } from 'vite'
import { characterView } from '../backend/src/modules/read/read-model.mjs'

const phase = 'broadcast'
const out = 'artifacts/fidelity/stream-roster'
fs.mkdirSync(out,{recursive:true})
const dir = '.backups.local/supabase-cleanup-2026-12-01-1796068987567/'
const manifest = JSON.parse(fs.readFileSync(dir+'manifest.json'))
const files = new Map(manifest.objects.filter(x=>x.storagePath.startsWith('assets/games/') && /^objects\/[a-f0-9]+\.bin$/.test(x.file)).map(x=>[x.storagePath,x]))
const docs = JSON.parse(fs.readFileSync('backups/roster/before-upcoming-1794617693962.json')).documents
const config={configFile:'frontend/vite.config.js',server:{host:'127.0.0.1',port:0,hmr:false},preview:{host:'127.0.0.1',port:0}}
const server = process.argv.includes('--production') ? await preview(config) : await createServer(config)
if(server.listen)await server.listen()
const origin=server.resolvedUrls.local[0]
const browser=await chromium.launch({channel:'msedge'})
try {
for(const game of ['zzz','gi','hsr','ww']){
 const items=docs.filter(x=>x.game===game && x.rarity.$numberInt==='5' && files.has(x.imagePath)).map(x=>characterView({...x,order:+x.order.$numberInt},origin))
 const limited=items.filter(x=>x.pool==='limited' && files.has(x.signatureWeapon?.imagePath)).sort((a,b)=>b.name.length-a.name.length)
 const standard=items.filter(x=>x.pool==='standard')
 console.log(game,limited.length,standard.length,limited.slice(0,2).map(x=>x.name))
 const page=await browser.newPage({reducedMotion:'reduce',serviceWorkers:'block'})
 const errors=[]
 await page.addInitScript(()=>{
  const timeout = window.setTimeout
  window.setTimeout=(fn,ms,...args)=>timeout(fn,ms===2500?150:ms,...args)
 })
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error') errors.push(m.text().slice(0,180))})
 let maintenance=false, empty=false
 let main, disconnected=false, damaged=false, loading=false
 function set(n,s,v,w,l){
  const list=[...limited.slice(0,n),...standard.slice(0,s)]
  main={selected:list.map(x=>x.slug),scores:{win:w,lose:l,...Object.fromEntries(list.flatMap((x,i)=>[[x.slug,v??i+1],['eq:'+x.equipment?.slug,v??i]]))}}
 }
 set(2,game==='ww'?5:6,null,27,13)
 await page.route('**/*',route=>{
  const url=new URL(route.request().url())
  if(url.origin!==new URL(origin).origin) return route.abort()
  if(url.pathname==='/api/characters'){
   if(empty)return route.fulfill({json:{limited:[],standard:[]}})
   if(loading)return new Promise(resolve=>setTimeout(()=>resolve(route.fulfill({json:{limited,standard}})),600))
   const list=structuredClone(limited)
   if(maintenance)for(const item of list){
    item.equipment.image=null
    item.equipment.equipmentImageUrl=null
   }
   if(damaged){
    list[0].image=list[0].characterImageUrl=null
    list[0].equipment.image=list[0].equipment.equipmentImageUrl=null
    list[1].image='data:image/webp;base64,AAAA'
    list[1].equipment.image='data:image/webp;base64,AAAA'
   }
   return route.fulfill({json:{limited:list,standard}})
  }
  if(url.pathname==='/api/state')return route.fulfill({json:disconnected?{}:{main}})
  if(url.pathname.startsWith('/api/'))return route.fulfill({json:{}})
  const file=files.get(url.pathname.slice(1))
  if(file){
   const send=()=>route.fulfill({path:dir+file.file,contentType:file.contentType})
   if(loading)return new Promise(resolve=>setTimeout(()=>resolve(send()),350))
   return send()
  }
  return route.continue()
 })
 if(game==='zzz'){
   const lineup=['sunbringer','robin','kafka','alice']
   if(!limited.some(x=>x.slug==='kafka')){
     const kafka=docs.find(x=>x.game===game&&x.slug==='kafka')
     limited.push(characterView({...kafka,imagePath:'assets/games/zzz/characters/kafka.webp',order: +kafka.order.$numberInt},origin))
   }
   const selected=[...lineup,...standard.map(x=>x.slug)]
   const previous=main
   main={selected,scores:{win:0,lose:0,sunbringer:1}}
   await page.setViewportSize({width:1919,height:682})
   await page.goto(origin+'obs/zzz')
   await page.waitForSelector('.obs-widget[data-connection-state="live"]')
   const cards=page.locator('.obs-limited')
   assert.equal(await cards.count(),4)
   const first=cards.first()
   assert.match(await first.textContent(),/SUNBRINGER/)
   const agent=await first.getByText('×1',{exact:true}).boundingBox()
   const engine=await first.getByText('×0',{exact:true}).boundingBox()
   assert.ok(agent.height>engine.height)
   await page.waitForTimeout(400)
   await page.screenshot({path:out+'/zzz-sunbringer.png',omitBackground:true})
   await page.setViewportSize({width:576,height:205})
     await page.waitForTimeout(300)
   await page.screenshot({path:out+'/zzz-4.png',omitBackground:true})
   main=previous
 }
 await page.goto(origin+'obs/'+game)
 await page.waitForSelector('.obs-widget[data-connection-state="live"]',{timeout:10000}).catch(async e=>{console.log(errors,await page.locator('body').innerText());throw e})
 for(const height of [1080,720]){
  await page.setViewportSize({width:height*16/9,height})
  await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('image')].map(el=>{const img=new Image();img.src=el.href.baseVal;return img.decode()}))})
  await page.waitForTimeout(200)
  console.log(height,await page.locator('.obs-widget').boundingBox(),await page.locator('image').count())
  await page.screenshot({path:out+'/'+phase+'-'+game+'-'+height+'.png',omitBackground:true})
 }
 const extras=docs.filter(x=>x.game===game&&x.pool==='standard'&&files.has(x.imagePath)&&!standard.some(y=>y.slug===x.slug))
 standard.push(...extras.slice(0,9-standard.length).map(x=>characterView({...x,order:+x.order.$numberInt},origin)))
 assert.equal(standard.length,9)
 for(const n of [0,1,3,4,5,6,7]){
   set(n,9,123,113,49)
   main.scores.noDoi=11
   main.scores.noBa=2
   await page.goto(origin+'obs/'+game+'?animate=0'+(n===4?'&stats=0&engines=0':''))
   await page.waitForSelector('.obs-widget[data-connection-state="live"]',{timeout:6000})
   assert.equal(await page.locator('.obs-limited').count(),Math.min(n,limited.length))
   assert.equal(await page.locator('.obs-standard').count(),Math.min(standard.length,9))
   const text=await page.locator('svg.obs-widget').textContent()
   assert.ok(text.includes('123')&&text.includes('NỔ ĐÔI')&&text.includes('NỔ BA'))
   assert.equal(await page.locator('[data-stat="noDoi"]').textContent(),'11')
   assert.equal(await page.locator('[data-stat="noBa"]').textContent(),'2')
   if(n===4)assert.ok(!text.includes('WIN')&&!text.includes('WEAPON')&&!text.includes('W-ENGINE')&&!text.includes('LIGHT CONE'))
   const outside=await page.evaluate(()=>[...document.querySelectorAll('svg.obs-widget text')].filter(el=>{
     const r=el.getBoundingClientRect()
     return r.left<0||r.right>innerWidth||r.top<0||r.bottom>innerHeight
   }).map(el=>el.textContent))
   if(outside.length){
     console.log(n,await page.evaluate(()=>[...document.querySelectorAll('svg.obs-widget text')].filter(el=>{const r=el.getBoundingClientRect();return r.left<0||r.right>innerWidth||r.top<0||r.bottom>innerHeight}).map(el=>[el.outerHTML,el.getBoundingClientRect().toJSON()])))
     await page.screenshot({path:out+'/outside.png'})
   }
   assert.deepEqual(outside,[])
   if(n===7){
     await page.waitForTimeout(350)
     await page.screenshot({path:out+'/'+game+'-dense.png',omitBackground:true})
     await page.setViewportSize({width:576,height:288})
     await page.waitForTimeout(300)
     await page.screenshot({path:out+'/'+game+'-7.png',omitBackground:true})
     set(2,5,87,14,12)
     await page.waitForFunction(()=>document.querySelectorAll('.obs-limited').length===2&&document.querySelector('.obs-limited').textContent.includes('87'),null,{timeout:8000})
   }
 }
 console.log('Roster changes and live scores passed',game)
 if(game==='ww'){
  const path='.backups.local/database-maintenance/signature-weapon-image-paths-before-2026-12-11T17-14-07-939Z.bson'
  const affected=BSON.deserialize(fs.readFileSync(path)).records.filter(x=>x.game==='ww'&&x.pool==='limited')
  limited.splice(0,limited.length,...affected.map(x=>characterView(x,origin)))
  maintenance=true
  for(let i=0;i<limited.length;i+=5){
   const batch=limited.slice(i,i+5)
   main={selected:batch.map(x=>x.slug),scores:{win:5,lose:5}}
   await page.goto(origin+'obs/ww')
   await page.waitForSelector(".obs-widget[data-connection-state=live]")
   await page.waitForFunction(n=>document.querySelectorAll('.obs-limited image').length===2*n,batch.length,{timeout:4500})
   await page.evaluate(()=>Promise.all([...document.querySelectorAll(".obs-limited image")].map(el=>{const img=new Image();img.src=el.href.baseVal;return img.decode()})))
   await page.waitForTimeout(650)
   await page.screenshot({path:out+'/restored-ww-recovery-'+i+'.png',omitBackground:true})
  }
  console.log('WW recovered',limited.length,'weapon images')
 }
 assert.deepEqual(errors,[])
 await page.close()
}
}finally{await browser.close();await server.close()}
