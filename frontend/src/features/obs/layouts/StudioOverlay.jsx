import {memo,useId,useLayoutEffect,useRef} from "react";
import {OverlayThemes,StatStrip} from "./CompactOverlay.jsx";
import {characterKey} from "../core/obsPresentation.js";
import {winPercent,outcome,dimensions} from "../core/studio.js";
import {label} from "../core/studioText.js";
import {giLuckTier} from "../games/gi/giLuck.js";
import AwakenedMaterials from "../shared/AwakenedMaterials.jsx";
import LuckMark from "../shared/LuckMark.jsx";
import {readCustomCounters} from "../../../../../shared/counters/customCounters.js";

export function CounterFields(game,scores){
  const base={noDoi:"X2",noBa:"X3",...(game==="gi"?{blas:"BLAS"}:{})};
  return [...Object.entries(base).map(([key,label])=>({key,label,value:scores[key]||0})),
    ...readCustomCounters(scores).map(row=>({key:row.id,label:row.label==="X3"?"X3 ★":row.label,value:row.value}))];
}

// Compose intrinsic boxes. All descendants retain their game's native aspect ratio.
function displayName(item,lang){
  const localized=item.names?.[lang]||item.translations?.[lang]?.name;
  return typeof localized==="string"&&localized.trim()?localized:item.label||item.name||item.slug||item.id||"";
}
function shortName(name,width,size){
  const chars=Array.from(name);
  const limit=Math.max(3,Math.floor(width/size));
  return chars.length>limit?chars.slice(0,Math.ceil((limit-1)/2)).join("")+"…"+chars.slice(-Math.floor((limit-1)/2)).join(""):name;
}
function stack(items,horizontal,gap){
  const children=items.filter(Boolean);
  if(!children.length)return null;
  const major=horizontal?"w":"h",minor=horizontal?"h":"w";
  const breadth=Math.max(...children.map(b=>b[minor]));
  let cursor=0;
  const nodes=children.map(b=>{
    const center=(breadth-b[minor])/2;
    const node=<g key={b.key} transform={"translate("+(horizontal?cursor:center)+" "+(horizontal?center:cursor)+")"}>{b.node}</g>;
    cursor+=b[major]+gap;
    return node;
  });
  return {key:children[0].key,w:horizontal?cursor-gap:breadth,h:horizontal?breadth:cursor-gap,node:nodes};
}

function PortraitView({weaponOnly,theme,id,item,gear,index,count,copies}){
  const Pair=theme.Pair;
  return <Pair {...{weaponOnly,id,item,gear,index,count,copies}}/>;
}
const Portrait=memo(PortraitView,(a,b)=>a.weaponOnly===b.weaponOnly&&a.theme===b.theme&&a.id===b.id&&a.item===b.item&&a.index===b.index&&a.count===b.count&&a.copies===b.copies&&a.gear?.id===b.gear?.id&&a.gear?.image===b.gear?.image);

function EventLayer({scores,game,active,animate,live,edge}){
  const ref=useRef(null);

  const previous=useRef(null),caption=useRef(null);
  useLayoutEffect(()=>{
    const event=outcome(previous.current,scores);
    previous.current=live?scores:null;
    if(!animate||!live||!event||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    caption.current.textContent=event.name+(event.amount>1?" +"+event.amount:"");
    caption.current.setAttribute("fill",event.key==="lose"?"#ff9285":"#a2ffe4");
    const animation=ref.current.animate([{opacity:0,scale:".76"},{opacity:1,offset:.28},{opacity:0,scale:"1"}],{duration:1100});
    return ()=>animation.cancel();
  },[scores,live,animate]);
  return <g>
    {active&&<LuckMark game={game} x={240} y={90} size={132}/>}
    <g ref={ref} opacity="0" style={{transformOrigin:"240px 90px"}}>
      <text ref={caption} x="240" y="101" textAnchor="middle" stroke="#101526" strokeWidth="5" paintOrder="stroke" fontWeight="bold" fontSize="32"/>
      {Array.from({length:16},(_,i)=><path key={i} transform={"rotate("+i*22.5+" 240 90)"} d="M240 4l5 26-5 11-5-11Z" fill={edge}/>)}
    </g>
  </g>;
}


function pad(box,w,h,key){
  return {w,h,key,node:box?<g transform={`translate(${(w-box.w)/2} ${(h-box.h)/2})`}>{box.node}</g>:null};
}
export function OverlayPlan({game,limited,standard,scores,resolveEquipment,config:c,connection="live"},id){
  const t=OverlayThemes()[game],Paint=t.Paint;
  const mode=c.module||c.layout,gap=c.gap;
  const density=c.density==="mini"?.65:c.density==="tight"?.79:1;
  const row=(...a)=>stack(a,true,gap),col=(...a)=>stack(a,false,gap);
  const wrap=(items,n=c.columns)=>{
    if(!items.length)return null;
    const w=Math.max(...items.map(x=>x.w)),h=Math.max(...items.map(x=>x.h));
    const count=Math.max(items.length,c.slots);
    const cols=c.auto?Math.min(count,Math.max(1,Math.floor((1100+gap)/(w+gap)))):Math.min(count,n);
    const lines=[];
    for(let i=0;i<count;i+=cols){
      const cells=Array.from({length:cols},(_,j)=>pad(items[i+j],w,h,items[i+j]?.key||"pad"+(i+j)));
      lines.push(row(...cells));
    }
    return col(...lines);
  };
  const rate=scoreRate(scores);
  const active=Boolean(c.luck&&rate>70);
  const show=k=>c.module?mode===k:c[k];
  const match=k=>!c.item||k===c.item;
  const seen=new Set();
  const pairGear=shouldPair(c,mode);
  const art=(item,index,kind)=>{
    const key=characterKey(item),weapon=kind==="weapons";
    const gear=weapon||(pairGear&&kind==="limited")?resolveEquipment(item):null;
    const {count,copies}=cardScores(scores,key,gear);
    if(weapon&&(!gear?.id||seen.has(gear.id))||!match(weapon?gear.id:key))return null;
    if(weapon)seen.add(gear.id);
    const hidden=c.zero&&!(weapon?copies:count||copies);
    if(hidden&&!c.reserve)return null;
    const start=weapon?({gi:150,hsr:141,ww:330,zzz:375}[game]):0;
    const width=(gear?t.pair:t.solo)-start;
    const factor=t.scale*c.art/100*density*(kind==="standard"?.72:1);
    const w=width*factor+10,h=t.height*factor+10;
    const names=cardNames(c,item,gear,weapon);
    const size=17*c.font/100;
    return {key:kind+(weapon?gear.id:key),w,h:h+names.length*(size+6),node:<g visibility={hidden?"hidden":undefined} data-card-key={kind+key} className={weapon?"studio-weapon":kind==="standard"?"obs-standard":"compact-pair"}>
      <svg x="5" y="5" width={w-10} height={h-10} overflow={weapon?"hidden":"visible"} viewBox={[t.x+start,0,width,t.height].join(" ")}>
        <Portrait weaponOnly={weapon} theme={t} {...{item,gear,id,index,count,copies}}/>
      </svg>
      {names.map((name,i)=><text key={i} x={w/2} y={h+size+i*(size+6)} textAnchor="middle" fontSize={size} fill={t.light} stroke="#111" strokeWidth="4" paintOrder="stroke"><title>{name}</title>{shortName(name,w,size)}</text>)}
    </g>};
  };
  const cards=(list,kind)=>show(kind)?list.map((item,i)=>art(item,i,kind)).filter(Boolean):[];
  const a=cards(limited,"limited"),b=["compact-limited","compact-columns"].includes(mode)?[]:cards(standard,"standard");
  const weapons=mode==="split"||!show("limited")?cards(limited,"weapons"):[];
  const stats=show("summary")?["win","lose","rate"].filter((_,i)=>c.statsMask&(1<<i)).map(key=>({key,label:label(c.lang,key).toUpperCase(),value:key==="rate"?rate==null?"—":rate+"%":scores[key]||0})):[];
  const pulls=show("custom")?CounterFields(game,scores).filter(f=>c.module?match(f.key)&&(!c.zero||f.value||c.reserve):c.pulls!=="off"&&(c.pulls==="all"||f.value||c.fixed)):[];
  const details=[...stats,...pulls.map(f=>({...f,hidden:!!(c.zero&&!f.value)}))];
  function strip(fields){
    if(!fields.length)return null;
    const width=96+fields.length*(density===1?152:density<.7?99:110);
    const stretch=density===1?1:density<.7?.8:.9;
    const key="stats-"+fields[0].key;
    return {key,w:width,h:88*stretch,node:<g transform={`translate(-14 0) scale(1 ${stretch})`}><StatStrip {...{game,t,id,width,fields}} font={c.font/100} y={0} index={details.indexOf(fields[0])}/></g>};
  }
  const batch=density<1&&mode!=="minimal"?6:4;
  const strips=()=>col(...Array.from({length:Math.ceil(details.length/batch)},(_,i)=>strip(details.slice(i*batch,i*batch+batch))));
  const middle=Math.ceil(a.length/2);
  const list=[...a,...weapons,...b];
  const band=(items,vertical)=>{
    const pack=vertical?col:row;
    if(!c.auto)return pack(...items);
    const limit=vertical?1000:1780;
    const groups=[];
    let size=0,line=[];
    for(const item of items.filter(Boolean)){
      const extent=vertical?item.h:item.w;
      if(line.length&&size+extent>limit){
        groups.push(pack(...line));
        size=0;
        line=[];
      }
      line.push(item);
      size+=extent+gap;
    }
    if(line.length)groups.push(pack(...line));
    return vertical?row(...groups):col(...groups);
  };
  const centered=()=>{
    const l=wrap(a.slice(0,middle)),r=wrap(a.slice(middle)),s=strips();
    if(!s||!l)return col(row(l,s,r),wrap([...weapons,...b]));
    const w=Math.max(l.w,r?.w||0),h=Math.max(l.h,r?.h||0);
    return col(row(pad(l,w,h,"left"),s,pad(r,w,h,"right")),wrap([...weapons,...b]));
  };
  const plans={
    compact:()=>col(wrap(a),wrap(weapons),wrap(b),strips()),
    "compact-limited":()=>col(strips(),wrap([...a,...weapons])),
    "compact-columns":()=>row(col(...details.map(f=>strip([f]))),col(...a,...weapons)),
    vertical:()=>band([...details.map(f=>strip([f])),...list],true),
    horizontal:()=>band([...list,strip(details)],false),
    grid:()=>wrap([...list,...details.map(f=>strip([f]))]),
    centered,
    minimal:()=>row(c.fixed?strips():strip(details),a[0]||weapons[0]||b[0]),
    split:()=>row(wrap(a),col(strips(),wrap(weapons)),wrap(b)),
    effects:()=>({w:480,h:180,node:<EventLayer {...{game,scores,active}} animate={c.animate} live={connection==="live"} edge={t.edge}/>}),
  };
  const parts=c.module?[...list,...details.map(f=>strip([f]))]:[];
  const box=plans[mode]?.()??(c.module?(c.flow==="row"?strip(details)||row(...parts):c.flow==="column"?col(...parts):mode==="summary"&&c.columns>=details.length?strip(details):wrap(parts)):null);
  if(!box)return null;
  return {...box,active,node:<>{active&&<AwakenedMaterials game={game}/>}<Paint id={id}/>{box.node}</>};
}

export default function StudioOverlay(props){
  const id="studio"+useId().replace(/\W/g,"");
  const box=OverlayPlan(props,id);
  const {config:c,game,preview,connection="live"}=props;
  const widget=useRef(null),previous=useRef(null);
  useLayoutEffect(()=>{
    const keys=new Set();
    for(const card of widget.current?.querySelectorAll("[data-card-key]")||[]){
      const key=card.dataset.cardKey;
      if(card.getAttribute("visibility")==="hidden")continue;
      keys.add(key);
      if(c.zero&&c.animate&&previous.current&&!previous.current.has(key)&&connection==="live"&&!matchMedia("(prefers-reduced-motion: reduce)").matches)
        card.animate([{opacity:.4,filter:"brightness(1.5)"},{opacity:1,filter:"brightness(1)"}],{duration:500});
    }
    previous.current=connection==="live"?keys:null;
  },[props.scores,connection,c.zero,c.animate]);
  if(!box)return preview?<span role="status">{label(c.lang,"empty")}</span>:null;
  const [w,h]=dimensions(box,100),[maxWidth,maxHeight]=dimensions(box,c.scale);
  return <div className="obs-page studio-source" data-obs-game={game} data-light="false" data-obs-animate={c.animate} data-hide-badge={c.hideBadge} style={{position:"absolute",...{"--badge":c.badge/100}}}>
    <svg ref={widget} className="obs-widget" lang={c.lang} data-connection-state={connection} data-game={game} data-layout={c.module||c.layout} data-high-luck={box.active||undefined} data-gi-luck={box.active&&game==="gi"?giLuckTier(scoreRate(props.scores)):undefined} viewBox={"0 0 "+w+" "+h} style={{maxWidth,maxHeight,margin:"auto"}}>
      <rect width={w} height={h} rx="8" fill="#090d16" fillOpacity={c.opacity/100}/>
      <g transform="translate(8 8)">{box.node}</g>
      {!!c.warn&&connection!=="live"&&<g><rect width="110" height="27" fill="#281f14"/><text x="6" y="20" fill="#ffd285" fontSize="17">⚠ {connection}</text></g>}
    </svg>
  </div>;
}


function cardNames(c,item,gear,weapon){
    const names=[];
    if(c.names)names.push(displayName(weapon?gear:item,c.lang));
    if(c.weaponNames&&gear&&!weapon)names.push(displayName(gear,c.lang));
    return names;
}

function cardScores(scores,key,gear){return {count:scores[key]||0,copies:gear?scores["eq:"+gear.id]||0:0}}
function scoreRate({win=0,lose=0}){return winPercent(win,lose)}
function shouldPair(c,mode){return !c.module&&c.weapons&&mode!=="split"}
