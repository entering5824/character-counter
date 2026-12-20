import { deferred } from "../support/deferred.mjs";
import assert from 'node:assert/strict'
import process from 'node:process'
import { build, launchBrowser, output } from "../support/browser.mjs";
import { createServer, preview } from 'vite'

const config = {build, configFile:'frontend/vite.config.js',server:{host:'127.0.0.1',port:0,hmr:false},preview:{host:'127.0.0.1',port:0}}
const server = process.argv.includes("--production") ? await preview(config) : await (await createServer(config)).listen()
const origin = server.resolvedUrls.local[0]
const browser = await launchBrowser()
try {
  const context = await browser.newContext({reducedMotion:'reduce',serviceWorkers:'block'})
  const dashboard = await context.newPage()
  const obs = await context.newPage()
  const user = {id:'fixture',username:'fixture',role:'user'}
  await dashboard.addInitScript(user=>{
    localStorage.setItem('authUser', JSON.stringify({...user,token:'fixture'}))
    localStorage.setItem('selectedGame','zzz')
    localStorage.setItem('obs-layout-choice:v1:fixture','seen')
  },user)
  const catalog = {
    limited:[{name:'Miyabi',slug:'miyabi',game:'zzz',pool:'limited',rarity:5,equipment:{slug:'hailstorm-shrine',name:'Hailstorm Shrine'}}],
    standard:[{name:'Grace',slug:'grace',game:'zzz',pool:'standard',rarity:5}]
  }
  const gear='eq:hailstorm-shrine'
  /** @type {{selected: string[], scores: Record<string, number>, revision: number}} */
  const main={selected:['miyabi','grace'],scores:{win:8,lose:4,miyabi:3,[gear]:2,grace:6},revision:1}
  const acknowledged = new Set()
  const calls=[]
  let slow=false,conflict=false,holdReset,holdWrite
  const resetGate = deferred(), writeGate = deferred()
  const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
  await context.route('**/*',async route=>{
    const req=route.request()
    const url=new URL(req.url())
    if(url.origin!==new URL(origin).origin)return route.abort()
    const path=url.pathname
    if(!path.startsWith('/api/'))return route.continue()
    const reply=json=>route.fulfill({json})
    if(path==='/api/auth/session')return reply({user})
    if(path==='/api/characters')return reply(catalog)
    if(path==='/api/state'||path==='/api/state/snapshot'){
      if(req.headers()['x-view']!=='obs'){
        calls.push(path)
        if(slow&&path==='/api/state') await delay(1600)
      }
      return reply({authenticated:true,main:{...main,acknowledgedMutationIds:[...acknowledged]}})
    }
    if(path.startsWith('/api/counters/')){
      const body=req.postDataJSON()
      calls.push(body.scope||body.key)
      if(body.scope){
        if(holdReset) await holdReset
        else await delay(550)
        if(conflict||body.expectedRevision!==main.revision)return route.fulfill({status:409,json:{error:'stale'}})
        if(body.scope==='selection'){
          for(const key of body.keys) main.scores[key]=0
        }else{
          if(body.scope==='all') main.scores={}
          main.scores={...main.scores,win:0,lose:0,noDoi:0,noBa:0}
        }
      }else{
        if(holdWrite) await holdWrite
        await delay(120)
        main.scores[body.key]=(main.scores[body.key]||0)+body.delta
      }
      acknowledged.add(body.clientMutationId)
      return reply({ok:true,revision:++main.revision})
    }
    return reply({})
  })
  dashboard.on('pageerror',e=>console.error(e.message))
  dashboard.setDefaultTimeout(5000)
  await Promise.all([dashboard.goto(origin),obs.goto(origin+'obs/zzz?owner=fixture')])
  const score=name=>dashboard.locator('.cc-counter[aria-label="'+name+'"] .cc-counter-value__number')
  const waitValue=async(name,n)=>score(name).filter({hasText:new RegExp('^'+n+'$')}).waitFor()
  const limited='Bộ đếm Miyabi',standard='Bộ đếm Grace'
  const click=label=>dashboard.getByRole('button',{name:label,exact:true}).click()
  const group=async name=>{
    await click('Đặt lại nhóm nhân vật '+name)
    await dashboard.getByRole('dialog').getByRole('button',{name:'Đặt lại',exact:true}).click()
  }
  const resetAll=async()=>{
    await click('Đặt lại bộ đếm')
    await click('Đặt lại tất cả')
    await dashboard.getByRole('dialog').getByRole('button',{name:'Đặt lại',exact:true}).click()
  }
  const obsScores=async values=>obs.waitForFunction(expected=>{
    const stats=['win','lose','rate'].map(key=>document.querySelector(`[data-stat="${key}"] .live-value`)?.textContent)
    const cards=[...document.querySelectorAll('.obs-roster-row .live-value')].map(el=>el.textContent)
    return expected.every((v,i)=>v===[...stats,...cards][i])
  },values,{timeout:6500}).catch(async error => {
    console.error('OBS values:', await obs.locator('.obs-widget .live-value').allTextContents());
    throw error;
  })
  await waitValue(limited,3)
  await obsScores(['8','4','67%','×3','×2','×6'])
  await click('Đặt lại bộ đếm')
  await click('Đặt lại tất cả')
  await dashboard.getByRole('dialog').screenshot({path:output+'/dashboard-reset.png'})
  await click('Giữ nguyên')
  await waitValue(limited,3)
  calls.length=0
  await group('giới hạn')
  await waitValue(limited,0)
  await obsScores(['8','4','67%','×0','×0','×6'])
  assert.deepEqual(calls,['selection'])
  assert.equal(main.scores.grace,6)
  await click('Tăng '+limited)
  await click('Đặt lại bộ đếm của Miyabi')
  await dashboard.getByRole('dialog').getByRole('button',{name:'Đặt lại',exact:true}).click()
  await dashboard.locator('.cc-home-dashboard-grid[aria-busy="false"]').waitFor()
  await waitValue(limited,0)
  assert.equal(main.scores.miyabi,0)
  assert.equal(main.scores.grace,6)
  await click('Tăng '+limited)
  await group('thường')
  await waitValue(standard,0)
  await obsScores(['8','4','67%','×1','×0','×0'])
  assert.equal(main.scores.miyabi,1)
  slow=true
  calls.length=0
  await click('Tăng '+standard)
  holdReset=resetGate.promise
  await resetAll()
  await waitValue(limited,0)
  assert.equal(main.scores.miyabi,1,'Dashboard preview precedes the server commit')
  resetGate.resolve()
  holdReset=null
  await obsScores(['0','0','—','×0','×0','×0'])
  console.log('Requests between increment and reset',calls)
  assert.deepEqual(calls,['grace','all'])
  await dashboard.locator('.cc-toast button').last().click()
  await waitValue(limited,1)
  await obsScores(['8','4','67%','×1','×0','×1'])
  // A 409 triggers a new read. Finish that recovery before holding the next write.
  const recovered = dashboard.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/state' && response.ok(), { timeout: 30000 }).catch(error => {
      console.error('Requests during conflict recovery:', calls);
      throw error;
    })
  conflict=true
  await resetAll()
  await waitValue(limited,0)
  await waitValue(limited,1)
  await dashboard.locator('.cc-toast--error').waitFor()
  assert.equal(main.scores.miyabi,1)
  await (await recovered).finished()
  await dashboard.locator('.cc-counter[aria-label="'+limited+'"] button.cc-counter-value:enabled').waitFor()
  conflict=false
  calls.length=0
  holdWrite=writeGate.promise
  await click('Tăng '+standard)
  await resetAll()
  await waitValue(limited,0)
  await dashboard.locator('.cc-toast--error').filter({hasText:'Chưa đặt lại'}).waitFor({timeout:8000})
  await waitValue(limited,1)
  writeGate.resolve()
  await obsScores(['8','4','67%','×1','×0','×2'])
  assert.deepEqual(calls,['grace'])
  console.log('Passed pending write timeout without late reset')
  console.log('Passed scoped resets, pending increment, OBS polling, undo and conflict recovery')
}finally{
  await browser.close()
  await server.close()
}
