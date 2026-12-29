import {GI_PAIR_INSET} from "./giCompactLayout.js";
import {memo,useId,useLayoutEffect,useRef} from "react";
import {OverlayThemes,StatStrip} from "./CompactOverlay.jsx";
import {characterKey} from "../core/obsPresentation.js";
import {winPercent,outcome,dimensions,hasStandard} from "../core/studio.js";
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

function PortraitView({tightGear,weaponOnly,theme,id,item,gear,index,count,copies}){
  const Pair=theme.Pair;
  return <Pair {...{tightGear,weaponOnly,id,item,gear,index,count,copies}}/>;
}
const Portrait=memo(PortraitView,(a,b)=>a.tightGear===b.tightGear&&a.weaponOnly===b.weaponOnly&&a.theme===b.theme&&a.id===b.id&&a.item===b.item&&a.index===b.index&&a.count===b.count&&a.copies===b.copies&&a.gear?.id===b.gear?.id&&a.gear?.image===b.gear?.image);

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


// Balance the number of portraits before centering each complete row.
function roster(items, columns, gap, lineGap=gap){
  if(!items.length)return null;
  const lines=[];
  for(let at=0;at<items.length;){
    const left=items.length-at;
    const n=Math.ceil(left/Math.ceil(left/columns));
    lines.push(stack(items.slice(at,at+n),true,gap));
    at+=n;
  }
  return stack(lines,false,lineGap);
}

function compose(mode,pairs,standard,stats){
  const across=(...boxes)=>stack(boxes,true,14);
  const down=(...boxes)=>stack(boxes,false,12);
  switch(mode){
    case "compact":{
      const heroes=roster(pairs,4,10);
      const bench=roster(standard,8,6);
      return down(heroes,bench,stats(6,Math.max(heroes?.w||0,bench?.w||0)));
    }
    case "compact-limited":{
      const heroes=roster(pairs,3,12);
      return down(stats(3,Math.min(heroes?.w||0,330)),heroes);
    }
    case "horizontal":
      return across(roster(pairs,5,10),roster(standard,Math.min(6,Math.ceil(standard.length/2)),5),stats(3,0));
    case "vertical":{
      const heroes=roster(pairs,2,10);
      const bench=roster(standard,pairs.length>1?5:4,5);
      return down(heroes,bench,stats(3,Math.max(heroes?.w||0,bench?.w||0)));
    }
    case "focus":{
      const heroes=roster(pairs,2,14);
      return down(heroes,stats(6,heroes?.w||0));
    }
    case "minimal":
      return across(roster(pairs,3,8),stats(3,0));
    default:return null;
  }
}

export function OverlayPlan({game,limited,standard,scores,resolveEquipment,config:c,connection="live"},id){
  const t=OverlayThemes()[game],Paint=t.Paint;
  const mode=c.module||c.layout,gap=c.gap;
  const columns=mode==="compact-columns";
  const legacyScale=c.density==="mini"?.65:c.density==="tight"?.79:1;
  const density=columns||c.module?legacyScale:({focus:1.08,minimal:.45,horizontal:.64,vertical:limited.length>1?.58:.76})[mode]||.8;
  const rate=scoreRate(scores);
  const active=Boolean(c.luck&&rate>70);
  const show=k=>c.module?mode===k:c[k]||(k==="limited"&&c.weapons);
  const match=k=>!c.item||k===c.item;
  const seen=new Set();
  const pairGear=!c.module&&c.weapons;
  const art=(item,index,kind)=>{
    const key=characterKey(item),weapon=kind==="weapons";
    const gear=weapon||(pairGear&&kind==="limited")?resolveEquipment(item):null;
    const {count,copies}=cardScores(scores,key,gear);
    if(weapon&&(!gear?.id||seen.has(gear.id))||!match(weapon?gear.id:key))return null;
    if(weapon)seen.add(gear.id);
    const hidden=hideCard(c.zero,weapon,count,copies);
    if(hidden&&!c.reserve)return null;
    const {tightGear,w,h,inset,start,width,factor}=portraitSize({weapon,game,columns,gear,t,c,density,kind});
    return {key:kind+(weapon?gear.id:key),w,h,node:<g visibility={hidden?"hidden":undefined} data-card-key={kind+key} className={weapon?"studio-weapon":kind==="standard"?"obs-standard":"compact-pair"}>
      <svg x={inset} y={inset} width={width*factor} height={t.height*factor} overflow={weapon?"hidden":"visible"} viewBox={[t.x+start,0,width,t.height].join(" ")}>
        <Portrait weaponOnly={weapon} theme={t} {...{tightGear,item,gear,id,index,count,copies}}/>
      </svg>
    </g>};
  };
  const cards=(list,kind)=>show(kind)?list.map((item,i)=>art(item,i,kind)).filter(Boolean):[];
  const a=cards(limited,"limited"),b=hasStandard(mode)||mode==="standard"?cards(standard,"standard"):[];
  const weapons=mode==="weapons"?cards(limited,"weapons"):[];
  const summary=show("summary")?["win","lose","rate"].filter((_,i)=>c.statsMask&(1<<i)).map(key=>({key,label:label(c.lang,key).toUpperCase(),value:key==="rate"?rate==null?"—":rate+"%":scores[key]||0})):[];
  const pulls=show("custom")?CounterFields(game,scores).filter(f=>c.module?match(f.key)&&(!c.zero||f.value||c.reserve):c.pulls!=="off"&&(c.pulls==="all"||f.value||c.fixed||(!columns&&f.key==="noDoi"))):[];
  const details=[...summary,...pulls.map(f=>({...f,hidden:!!(c.zero&&!f.value)}))];
  function strip(fields){
    if(!fields.length)return null;
    const width=96+fields.length*(density===1?152:density<.7?99:110);
    const stretch=density===1?1:density<.7?.8:.9;
    const key="stats-"+fields[0].key;
    return {key,w:width,h:88*stretch,node:<g transform={`translate(-14 0) scale(1 ${stretch})`}><StatStrip {...{game,t,id,width,fields}} font={c.font/100} y={0} index={details.indexOf(fields[0])}/></g>};
  }
  function stats(maxColumns,target){
    if(!details.length)return null;
    const rows=Math.ceil(details.length/maxColumns);
    const n=Math.ceil(details.length/rows);
    const scale=mode==="minimal"?.51:mode==="horizontal"?.59:mode==="vertical"?.56:.68;
    const w=Math.max((78+n*112)*scale,Math.min(target,(90+n*164)*scale));
    const h=88*rows*scale;
    return {key:"summary",w,h,node:<g transform={`scale(${scale}) translate(${rows===1?-14:0} 0)`}>
      <StatStrip stableRate {...{game,t,id,rows}} width={w/scale} fields={details} font={c.font/100} y={0} index={0}/>
    </g>};
  }
  function modulePlan(){
    if(mode==="effects")return {w:480,h:180,node:<EventLayer {...{game,scores,active}} animate={c.animate} live={connection==="live"} edge={t.edge}/>};
    const items=[...a,...weapons,...b];
    const flow=c.flow==="column"?1:c.flow==="row"?Infinity:c.columns;
    if(details.length)return stats(Number.isFinite(flow)?flow:details.length,0);
    if(!items.length)return null;
    const width=Math.max(...items.map(x=>x.w));
    const count=c.auto&&c.flow==="grid"?Math.max(1,Math.floor((1100+gap)/(width+gap))):flow;
    return roster(items,count===Infinity?items.length:count,gap);
  }
  // The approved two-column preset retains its original stacked stat panels.
  const box=c.module?modulePlan():columns
    ?stack([stack(details.map(f=>strip([f])),false,gap),stack(a,false,gap)],true,gap)
    :compose(mode,a,b,stats);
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


function portraitSize({weapon,game,columns,gear,t,c,density,kind}){
    // The GI portrait includes a transparent arch gutter. Keep the full
    // native box for Columns and trim only unused units elsewhere.
    const tightGear=!columns&&!c.module;
    const cropGi=tightGear&&game==="gi";
    const start=weapon?({gi:150,hsr:141,ww:330,zzz:375}[game]):cropGi?12:0;
    const width=(gear?t.pair:t.solo)-start-(cropGi?(gear?GI_PAIR_INSET:12):0);
    const factor=t.scale*c.art/100*density*(kind==="standard"?(c.module ? .72 : .55):1);
    const inset=columns||c.module?5:0;
    const w=width*factor+2*inset,h=t.height*factor+2*inset;
    return {tightGear,w,h,inset,start,width,factor};
}

function hideCard(zero,weapon,count,copies){return zero&&!(weapon?copies:count||copies)}
function cardScores(scores,key,gear){return {count:scores[key]||0,copies:gear?scores["eq:"+gear.id]||0:0}}
function scoreRate({win=0,lose=0}){return winPercent(win,lose)}
