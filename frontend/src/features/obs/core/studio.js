export const presets = ["compact","compact-limited","compact-columns","horizontal","vertical","focus","minimal"];
export const hasStandard = layout => ["compact","horizontal","vertical"].includes(layout);
export function presetId(key) {
  if (presets.includes(key)) return key;
  if (["grid","centered","split"].includes(key)) return "compact";
  return "";
}
export const modules = ["summary","limited","weapons","standard","custom","effects"];
export const ranges = {scale:[40,150,100],art:[50,150,100],font:[75,125,100],badge:[70,110,100],gap:[0,48,10],columns:[1,12,4],opacity:[0,100,0]};
// Keep the original OBS v2 scale in URLs and profiles. Only the control uses 100 as its maximum.
const [scaleMin,scaleMax]=ranges.scale;
export const studioScaleMin=Math.round(100*scaleMin/scaleMax);
export function displayScale(scale){
  return studioScaleMin+Math.round((scale-scaleMin)*(100-studioScaleMin)/(scaleMax-scaleMin));
}
export function sourceScale(value){
  return scaleMin+Math.round((value-studioScaleMin)*(scaleMax-scaleMin)/(100-studioScaleMin));
}
export const flags = ["summary","limited","weapons","standard","custom","zero","animate","luck"];
export const locales = ["vi","en","id","th","zh","ja","ko"];
export function normalize(input = {}) {
  const config = { scale:100 };
  for (const [key,[min,max,initial]] of Object.entries(ranges)) {
    const value = input[key];
    config[key] = /^\d{1,3}$/.test(value) ? Math.min(max,Math.max(min,Number(value))) : initial;
  }
  for (const key of flags) config[key] = [0,1,"0","1"].includes(input[key]) ? Number(input[key]) : Number(key!=="zero");
  for(const key of ["reserve","hideBadge","clean","auto","fixed","warn"]) config[key]=Number([1,"1"].includes(input[key]));
  return Object.assign(config,{
    density:["normal","tight","mini"].includes(input.density)?input.density:"normal",
    statsMask:/^[1-7]$/.test(input.statsMask)?Number(input.statsMask):7,
    pulls:["positive","all","off"].includes(input.pulls)?input.pulls:"positive",
    slots:/^([1-9]|1[0-2])$/.test(input.slots)?Number(input.slots):0,
    layout:presetId(input.layout)||"compact",
    module:modules.includes(input.module)?input.module:"",
    lang:locales.includes(input.lang)?input.lang:"en",
    flow:["row","column","grid"].includes(input.flow)?input.flow:"grid",
    item:typeof input.item==="string" && /^[\w-]{1,100}$/.test(input.item)?input.item:"",
  });
}
export function studioPath(game,owner,raw) {
  const params=new URLSearchParams({v:"2",owner});
  const base=normalize();
  for(const [key,value] of Object.entries(normalize(raw))) if(value!==base[key]||["lang","layout"].includes(key)) params.set(key,String(value));
  return "/obs/"+game+"?"+params;
}

export function validStudioQuery(params) {
  for (const key of ["layout","module","item","owner","v"]) if(params.getAll(key).length>1)return false;
  const raw=Object.fromEntries(params), c=normalize(raw);
  if(raw.layout!==undefined&&!presetId(raw.layout))return false;
  if(raw.module!==undefined&&(!c.module||raw.module!==c.module))return false;
  if(raw.item!==undefined&&(!c.item||!["limited","standard","custom","weapons"].includes(c.module)&&
    (c.module||c.layout!=="minimal")))return false;
  return true;
}

export function winPercent(win,lose){
  const total=Number(win)+Number(lose);
  if(!total)return null;
  const value=100*Number(win)/total;
  if(value>99&&value<100)return Math.min(99.9,Math.round(value*10)/10);
  if(value>0&&value<1)return Math.max(.1,Math.round(value*10)/10);
  return Math.round(value);
}

export function outcome(before,after){
  if(!before)return null;
  const delta=k=>(Number(after[k])||0)-(Number(before[k])||0);
  if(Object.keys(before).some(k=>delta(k)<0))return null;
  const key=["noBa","noDoi","blas","win","lose",...Object.keys(after).filter(k=>k.startsWith("custom:"))].find(k=>delta(k)>0);
  if(!key)return null;
  const name=({noBa:"X3",noDoi:"X2",blas:"BLAS",win:"✓",lose:"×"})[key]||key.split(":").pop();
  const amount=Math.max(delta(key),delta("win")+delta("lose"));
  return {key,name,amount};
}


export function dimensions(box,scale){
  return box?[box.w,box.h].map(n=>Math.ceil(Math.ceil(n+16)*scale/100)):null;
}

