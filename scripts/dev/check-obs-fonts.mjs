// Usage: node scripts/dev/check-obs-fonts.mjs "http://localhost:5173/obs/gi?owner=..." [...]
import { chromium } from 'playwright';
const names={gi:'Noto Serif',hsr:'Exo 2',zzz:'Barlow Condensed',ww:'Chakra Petch'};
const urls=process.argv.slice(2);
if(!urls.length) throw new Error('Supply one or more actual OBS URLs (Full or Compact).');
const browser=await chromium.launch();
try {
  for(const url of urls){
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    const failures=[];
    page.on('response',r=>{if(r.url().includes('/fonts/obs-v2/')&&!r.ok()) failures.push(`${r.status()} ${r.url()}`);});
    await page.goto(url,{waitUntil:'domcontentloaded'});
    const widget=page.locator('svg.obs-widget[data-game]');
    await widget.waitFor({timeout:30000});
    await widget.locator('text[data-obs-type]').first().waitFor({timeout:30000});
    await page.evaluate(()=>document.fonts.ready);
    const game=await widget.getAttribute('data-game');
    const cdp=await page.context().newCDPSession(page);
    await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
    const {root}=await cdp.send('DOM.getDocument');
    const {nodeIds}=await cdp.send('DOM.querySelectorAll',{nodeId:root.nodeId,selector:'svg.obs-widget text[data-obs-type]'});
    const report=[];
    for(const nodeId of nodeIds){
      const {fonts}=await cdp.send('CSS.getPlatformFontsForNode',{nodeId});
      const {object}=await cdp.send('DOM.resolveNode',{nodeId});
      const {result}=await cdp.send('Runtime.callFunctionOn',{objectId:object.objectId,functionDeclaration:'function(){return this.textContent}',returnByValue:true});
      if(fonts.length) report.push({text:result.value,fonts});
    }
    const bad=report.filter(r=>r.fonts.some(f=>!f.isCustomFont||!f.familyName.replace(/\s+/g,' ').toLowerCase().includes(names[game].toLowerCase())));
    console.log(JSON.stringify({url,game,expected:names[game],checked:report.length,bad,failures},null,2));
    if(!report.length||bad.length||failures.length) process.exitCode=1;
    await page.close();
  }
} finally {await browser.close();}
