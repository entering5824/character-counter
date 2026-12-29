import {normalize,presetId,presets,modules,locales,validStudioQuery} from "./studio.js";

export function readStudio(key){
  try{
    const raw=JSON.parse(localStorage.getItem(key)||"{}");
    const valid=[...presets,...modules];
    const profiles={...raw.profiles};
    for(const legacy of [raw.current,raw.lastPreset,"grid","centered","split"]){
      if(presetId(legacy)==="compact" && profiles[legacy]) profiles.compact ??= profiles[legacy];
    }
    return {
      current:modules.includes(raw.current)?raw.current:presetId(raw.current)||"compact",
      lastPreset:presetId(raw.current)||presetId(raw.lastPreset)||"compact",
      lastModule:modules.includes(raw.current)?raw.current:modules.includes(raw.lastModule)?raw.lastModule:"summary",
      bg:["clear","light","dark","game"].includes(raw.bg)?raw.bg:"clear",
      lang:locales.includes(raw.lang)?raw.lang:"",
      profiles:Object.fromEntries(valid.filter(k=>profiles[k]).map(k=>[k,normalize(profiles[k])])),
      scenes:Array.isArray(raw.scenes)?raw.scenes.filter(s=>typeof s?.name==="string"&&s.config):[],
    };
  }catch{return {current:"compact",profiles:{},scenes:[],bg:"clear",lastPreset:"compact",lastModule:"summary",lang:""};}
}

export function importScene(value,game){
  const url=new URL(value,location.origin);
  if(url.pathname!=="/obs/"+game||url.searchParams.get("v")!=="2"||!validStudioQuery(url.searchParams))return null;
  return normalize(Object.fromEntries(url.searchParams));
}

export function mergeStudio(previous,next,latest){
  const merged={...latest,profiles:{...latest.profiles}};
  for(const k of Object.keys(next)){
    if(k!=="profiles"&&next[k]!==previous[k])merged[k]=next[k];
  }
  for(const [key,profile] of Object.entries(next.profiles)){
    if(profile!==previous.profiles[key])merged.profiles[key]=profile;
  }
  return merged;
}
