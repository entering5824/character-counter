import fs from 'node:fs'
import process from 'node:process'
import { build, fixturePath, launchBrowser, output } from "../support/browser.mjs";
import { preview, createServer } from 'vite'
import pngjs from 'pngjs'
const { PNG } = pngjs
const base=(process.env.QA_ART || 'artifacts/fidelity') + '/'
const out=output+'/fidelity/'+(process.argv[3] || 'current')+'/'
fs.mkdirSync(out,{recursive:true})
/** @type {[string, string, string, number, number][]} */
const cases=[
 ['gi','furina arlecchino','diluc jean mona keqing qiqi tighnari dehya sample-jean sample-mona',156,399],
 ['ww','shorekeeper camellya','calcharo verina encore jianxin lingyang aalto sanhua danjin mortefi',140,392],
 ['zzz','miyabi ellen','von-lycaon grace koleda soldier-11 rina nekomata ben anton anby',145,409],
 ['hsr','acheron aventurine','himeko welt bronya gepard clara bailu yanqing sample-himeko sample-clara',139,414],
 ['hsr','acheron aventurine firefly robin black-swan feixiao sparkle','himeko welt bronya gepard clara bailu yanqing sample-duo-a sample-duo-b',123,535],
]
const docs=JSON.parse(fs.readFileSync(fixturePath('QA_ROSTER'), 'utf8')).documents
const config={build, configFile:'frontend/vite.config.js',server:{host:'127.0.0.1',port:0,hmr:false},preview:{host:'127.0.0.1',port:0}}
const server = process.argv.includes("--production") ? await preview(config) : await (await createServer(config)).listen()
const origin=server.resolvedUrls.local[0]
const browser=await launchBrowser()
const results=[]
try {
for(const [idx,[game,lim,std,a,b]] of cases.entries()){
 const n=idx+1
 const ref=PNG.sync.read(fs.readFileSync((process.argv[2] || base+'originals')+'/image-'+n+'.png'))
 const {width,height}=ref
 const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',serviceWorkers:'block'})
 page.on('pageerror',e=>console.error(e.message))
 const limited=lim.split(' ').map(slug=>{
   const d=docs.find(x=>x.slug===slug&&x.game===game)
   return {slug,game,name:d.name,pool:'limited',rarity:5,equipment:{slug:d.signatureWeapon.slug,name:d.signatureWeapon.name}}
 })
 const standard=std.split(' ').map(slug=>({slug,game,name:slug,pool:'standard',rarity:5,image:slug.startsWith('sample-')?origin+slug+'.png':null}))
 const scores={win:27,lose:13}
 limited.forEach((x,i)=>{
   scores[x.slug]=(n===5?[6,5,3,2,4,5,2]:[8,5])[i]
   scores['eq:'+x.equipment.slug]=[4,2,1,2,3,1,1][i]
 })
 standard.forEach((x,i)=>scores[x.slug]=[2,1,1,2,1,2,1,1,2][i])
 const main={selected:[...limited,...standard].map(x=>x.slug),scores}
 await page.route('**/*',route=>{
   const url=new URL(route.request().url())
   if(url.origin!==new URL(origin).origin)return route.abort()
   if(url.pathname==='/api/characters')return route.fulfill({json:{limited,standard}})
   if(url.pathname==='/api/state')return route.fulfill({json:{main}})
   if(url.pathname.startsWith('/api/'))return route.fulfill({json:{}})
   const sample=standard.find(x=>x.image===url.href)
   if(sample)return route.fulfill({path:base+game+'/'+sample.slug+(n===5?'-dense':'')+'.png'})
   return route.continue()
 })
 await page.goto(origin+'obs/'+game)
 await page.waitForSelector('.obs-widget[data-connection-state="live"]',{timeout:12000})
 await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('image')].map(el=>{const img=new Image();img.src=el.href.baseVal;return img.decode()}))})
 if(process.argv.includes('--stream')){
   for(const target of [576,384]){
     await page.setViewportSize({width:target,height:Math.ceil(height*target/width)})
     await page.screenshot({path:out+game+'-'+limited.length+'-'+target+'.png',omitBackground:true})
   }
   await page.close()
   continue
 }
 const actual=PNG.sync.read(await page.screenshot({path:out+n+'.png',animations:"disabled"}))
 const diff=new PNG({width,height})
 function score(from,to){
   let err=0
   for(let i=from*width*4;i<to*width*4;i+=4){
     for(let j=i;j<i+3;j++){
       const delta=Math.abs(actual.data[j]-ref.data[j])
       err+=delta
       diff.data[j]=Math.min(255,delta*3)
     }
     diff.data[i+3]=255
   }
   return +(100-100*err/((to-from)*width*765)).toFixed(3)
 }
 const result={n,game,full:score(0,height),header:score(0,a),limited:score(a,b),standard:score(b,height)}
 console.log(result)
 results.push(result)
 fs.writeFileSync(out+n+'-diff.png',PNG.sync.write(diff))
 const half=Math.floor(height/2),w=Math.floor(width/2)
 const pair=new PNG({width:w,height:half*2+4})
 for(const [k,img] of [ref,actual].entries())for(let y=0;y<half;y++)for(let x=0;x<w;x++){
    const i=8*(y*width+x)
    for(let c=0;c<4;c++){
     const p=i+c,q=p+4*width
     pair.data[4*((y+(half+4)*k)*w+x)+c]=(img.data[p]+img.data[p+4]+img.data[q]+img.data[q+4])/4
    }
 }
 fs.writeFileSync(out+n+'-pair.png',PNG.sync.write(pair))
 await page.close()
}
if(results.length)fs.writeFileSync(out+'scores.json',JSON.stringify(results,null,2))
if(results.some(r=>r.full<=95))process.exitCode=1
}finally{await browser.close();await server.close()}
