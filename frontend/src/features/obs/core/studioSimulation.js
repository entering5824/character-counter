import { readCustomCounters,customKey } from "../../../../../shared/counters/customCounters.js";

const keyOf=item=>item?.slug||item?.name||"";
export function simulate(source,type,all,config){
  const scores={...source.scores};
  let limited=source.limited;
  const {item,module}=config;
  const target=module==="standard"?source.standard:limited;
  const selected=item?target.find(i=>(module==="weapons"?source.resolveEquipment(i)?.id:keyOf(i))===item):target[0];
  const add=(key,delta=1)=>{
    if(key)scores[key]=Math.min(99999,Math.max(0,Number(scores[key]||0)+delta));
  };
  if(type==="empty"||type==="start"){
    for(const k of Object.keys(scores))scores[k]=0;
    return {...source,scores,empty:type==="empty"};
  }
  if(type==="limited"){
    const other=all.find(i=>!limited.some(j=>keyOf(j)===keyOf(i)));
    limited=other?[other,...limited.slice(1)]:[...limited.slice(1),...limited.slice(0,1)];
  }
  if(["win","lose","blas"].includes(type))add(type);
  if(type==="X2"||type==="X3")add(type==="X2"?"noDoi":"noBa");
  if(type==="+"||type==="−")add(keyOf(selected),type==="+"?1:-1);
  if(type==="gear+"||type==="gear−"){
    const gear=selected&&source.resolveEquipment(selected);
    if(gear)add("eq:"+gear.id,type==="gear+"?1:-1);
  }
  if(type==="custom"){
    const row=readCustomCounters(scores).find(r=>!module||!item||r.id===item);
    add(row?customKey(row):"custom:preview:DEMO");
  }
  if(type.startsWith("rate-")){
    const win=Number(type.slice(5));
    Object.assign(scores,{win,lose:100-win});
  }
  if(type==="large")populateLarge(scores,source,limited);
  return {...source,scores,limited,empty:false};
}

function populateLarge(scores,source,limited){
    for(const i of [...limited,...source.standard]){
      scores[keyOf(i)]=99999;
      const gear=source.resolveEquipment(i);
      if(gear)scores["eq:"+gear.id]=99999;
    }
    for(const row of readCustomCounters(scores))scores[customKey(row)]=99999;
    Object.assign(scores,{win:99999,lose:12345,noDoi:99999,noBa:99999,blas:99999});
  }
