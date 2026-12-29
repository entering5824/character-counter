import {Monitor,LayoutTemplate,Columns2,PanelLeft,Rows2,Focus,Minimize2,GalleryHorizontal,ChartColumn,Users,Swords,UserRound,Hash,Sparkles,Check,Copy,ExternalLink,ChevronDown,SlidersHorizontal,X} from "lucide-react";
import {useState,useEffect,useRef,useLayoutEffect} from "react";
import Dialog from "@/shared/components/Dialog.jsx";
import {language,languages} from "@/shared/i18n/language.js";
import {equipmentFor as resolve,withWwImages} from "../core/studioCatalog.js";
import {characterKey} from "../core/obsPresentation.js";
import {hasStandard,presets,modules,normalize,studioPath,ranges,locales,dimensions,studioScaleMin,displayScale,sourceScale} from "../core/studio.js";
import {label,describe} from "../core/studioText.js";
import {readStudio,mergeStudio} from "../core/studioProfiles.js";
import {simulate} from "../core/studioSimulation.js";
import StudioOverlay,{OverlayPlan,CounterFields} from "../layouts/StudioOverlay.jsx";
import "../styles/ObsScreen.css";
import "../styles/ObsChoice.css";

const t=k=>label(language,k);
const icons=[LayoutTemplate,Rows2,Columns2,GalleryHorizontal,PanelLeft,Focus,Minimize2];
const moduleIcons=[ChartColumn,Users,Swords,UserRound,Hash,Sparkles];
const defaults=(lang,layout)=>normalize({lang,layout,density:"tight",gap:6,auto:1,clean:1,reserve:1,
  ...(layout==="compact-columns"?{fixed:1,pulls:"all"}:{})});
const measure=props=>dimensions(OverlayPlan(props,"measure"),props.config.scale);
const size=d=>d?.join(" × ")||"—";
const title=k=>k==="gear+"||k==="gear−"?t("weapons")+" "+k.at(-1):t(k);
function Preview({source,config,empty,canvas}){
  const bg=canvas?"game":"clear";
  const ref=useRef(null);
  const [scale,setScale]=useState(1);
  const [width,height]=canvas||[0,0];
  useLayoutEffect(()=>{
    if(!width)return;
    const stage=ref.current;
    const fit=()=>setScale(Math.min(stage.clientWidth/width,stage.clientHeight/height));
    fit();
    const observer=new ResizeObserver(fit);
    observer.observe(ref.current);
    return ()=>observer.disconnect();
  },[width,height]);
  return <div ref={ref} className={"studio-stage "+bg} inert>
    <div className={"studio-frame "+bg} style={{width:width||"100%",height:height||"100%",transform:width?"translate(-50%,-50%) scale("+scale+")":"none",backgroundImage:bg==="game"?"url(/backgrounds/"+source.game+".webp)":undefined}}>
      {empty?t("empty"):<StudioOverlay {...source} config={config} preview/>}
    </div>
  </div>;
}

function Range({field,value:stored,onChange:save}){
  const isScale=field==="scale";
  const value=isScale?displayScale(stored):stored;
  const onChange=n=>{if(n!==value)save(isScale?sourceScale(n):n)};
  const [min,max]=isScale?[studioScaleMin,100]:ranges[field];
  return <label className="studio-range">{title(field)}
    <input type="range" min={min} max={max} value={value} onChange={e=>onChange(+e.target.value)}/>
    <input aria-label={title(field)+" #"} type="number" min={min} max={max} key={value} defaultValue={value}
      onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur()}}
      onBlur={e=>{const n=Number(e.target.value);if(e.target.value&&Number.isInteger(n)&&n>=min&&n<=max)onChange(n);else e.target.value=String(value)}}/>
  </label>;
}

function StudioSettings({module,current,config,items,missing,change,children}){
  const field=k=><Range key={k} field={k} value={config[k]} onChange={v=>change({[k]:v})}/>;
  const check=k=><label key={k}><input type="checkbox" checked={!!config[k]} onChange={e=>change({[k]:+e.target.checked})}/> {title(k)}</label>;
  const art=["limited","standard","weapons"].includes(module);
  return <section className="studio-settings">
    {!module&&<div className="studio-quick">{check("weapons")}{hasStandard(current)&&check("standard")}{check("custom")}</div>}
    <details>
      <summary><SlidersHorizontal size={16}/>{t("advanced")}<ChevronDown size={16}/></summary>
      <div className="studio-options">
        <div className="studio-choices">
          {module==="summary"&&["win","lose","rate"].map((k,i)=><label key={k}><input type="checkbox" checked={!!(config.statsMask&(1<<i))} disabled={config.statsMask===(1<<i)} onChange={()=>change({statsMask:config.statsMask^(1<<i)})}/> {t(k)}</label>)}
          {check("animate")}{check("luck")}
          {(art||!module||module==="custom")&&check("zero")}
        </div>
        {field("scale")}
        <label>{t("lang")}<select value={config.lang} onChange={e=>change({lang:e.target.value})}>{locales.map(k=><option key={k} value={k}>{languages[k].name}</option>)}</select></label>
        {art&&<label>{t("flow")}<select value={config.flow} onChange={e=>change({flow:e.target.value})}>{["row","column","grid"].map(k=><option key={k} value={k}>{t(k)}</option>)}</select></label>}
        {(items.length>0||missing)&&<label>{t(module||"limited")}
          <select value={config.item} onChange={e=>change({item:e.target.value})}>
            <option value="">{t("all")}</option>
            {missing&&<option disabled value={config.item}>⚠ {t("empty")}</option>}
            {items.map(([k,v])=><option key={k} value={k}>{v}</option>)}
          </select></label>}
        {field("opacity")}
        <button onClick={()=>change(defaults(language,current))}>{t("reset")}</button>
      </div>
      {children}
    </details>
  </section>;
}

function StudioFooter({syncing,storageError,invalid,missing,module,lastCopy,url,live,showUrl,setShowUrl,feedback,copy}){
  return (<footer className="studio-footer">
      {syncing&&<div role="alert">{t("pending")}</div>}
      {storageError&&<div role="alert">{t("saveError")}</div>}
      {invalid&&<div role="alert">{missing?t("missing"):module==="effects"?t("effectsOff"):t("emptySource")}</div>}
      {lastCopy&&lastCopy!==url&&<div role="alert">{t("changed")}</div>}
      <div className="studio-tools">
        <b>Browser Source · {size(live)}</b>
        <button aria-expanded={showUrl} onClick={()=>setShowUrl(!showUrl)}>URL</button>
        <a href={url} target="_blank" rel="noreferrer"><ExternalLink size={15}/>{t("open")}</a>
        <span role="status">{feedback?.url===url&&feedback.text}</span>
        <button className="studio-primary" disabled={invalid} onClick={copy}><Copy size={16}/>{t("copy")}</button>
      </div>
      <input hidden={!showUrl} readOnly aria-label="Browser Source URL" value={url} onFocus={e=>e.target.select()}/>
    </footer>);
}

export default function ObsChoice({gameId:game,username,limited,standard,scores,all,onClose,syncing=false}){
  const key="obs-studio:2:"+game+":"+username.toLowerCase();
  const [saved,setSaved]=useState(()=>readStudio(key));
  const [storageError,setStorageError]=useState(false);
  const [feedback,setFeedback]=useState(null);
  const [simulation,setSimulation]=useState(null);
  const [canvas,setCanvas]=useState("");
  const [showUrl,setShowUrl]=useState(false);
  const [lastCopy,setLastCopy]=useState(()=>{
    try{return sessionStorage.getItem(key+":last-copy")||""}catch{return ""}
  });
  const list=useRef(null),copyId=useRef(0);
  const {current,profiles}=saved;
  const module=modules.includes(current)?current:"";
  const profile=profiles[current]||defaults(saved.lang||language,current);
  const config=normalize({...profile,layout:current,module,
    ...(!module?{limited:1,summary:1,statsMask:7,pulls:profile.pulls==="off"?"positive":profile.pulls}:{}),
  });
  const {source,items,missing,live,invalid,url,preview,frame}=studioState({
    game,limited,standard,scores,config,username,current,module,simulation,canvas
  });
  const group=module?modules:presets;
  useEffect(()=>{
    const sync=e=>{
      if(e.key!==key||storageError)return;
      copyId.current++;
      setSimulation(null);
      setSaved(readStudio(key));
    };
    window.addEventListener("storage",sync);
    return ()=>window.removeEventListener("storage",sync);
  },[key,storageError]);
  useLayoutEffect(()=>{
    list.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({block:"nearest",inline:"nearest"});
  },[current]);
  function save(next){
    copyId.current++;
    setFeedback(null);
    const updated=mergeStudio(saved,next,storageError?{...readStudio(key),...saved}:readStudio(key));
    setSaved(updated);
    try{localStorage.setItem(key,JSON.stringify(updated));setStorageError(false)}
    catch{setStorageError(true)}
  }
  function change(patch){
    const next=normalize({...config,...patch,layout:current,module});
    if(next.item!==config.item)setSimulation(null);
    save({...saved,profiles:{...profiles,[current]:next}});
  }
  function select(kind){
    setSimulation(null);
    save({...saved,current:kind,[modules.includes(kind)?"lastModule":"lastPreset"]:kind,
      profiles});
  }
  function run(type){
    const base=simulation?.base||source;
    const state=simulation?.state||source;
    setSimulation({base,state:simulate(state,type,all,config),history:[...(simulation?.history||[]),{type,state}]});
  }
  function undo(){
    const history=simulation.history.slice(0,-1);
    setSimulation(history.length?{...simulation,state:simulation.history.at(-1).state,history}:null);
  }
  async function copy(){
    const token=++copyId.current;
    try{
      await navigator.clipboard.writeText(url);
      if(copyId.current===token){
        setLastCopy(url);
        setFeedback({url,text:t("copied")});
        try{sessionStorage.setItem(key+":last-copy",url)}catch{/* clipboard still succeeded */}
      }
    }catch{
      if(copyId.current===token){setShowUrl(true);setFeedback({url,text:t("manual")})}
    }
  }
  const simTypes=simulationActions(module,game);
  const heading=<><Monitor size={20}/> OBS Studio <small>{game.toUpperCase()}</small></>;
  return <Dialog open onClose={onClose} panelClassName="studio-panel" title={heading}>
    <div className="studio-tools studio-header">
      <button aria-pressed={!module} onClick={()=>select(saved.lastPreset)}>{t("presets")}</button>
      <button aria-pressed={!!module} onClick={()=>select(saved.lastModule)}>{t("modules")}</button>
      <button className="studio-close" onClick={onClose} aria-label={t("close")}><X size={19}/></button>
    </div>
    <div className="studio-scroll">
    <div className="studio-columns">
      <nav ref={list} className="studio-list" aria-label={module?t("modules"):t("presets")}>
        {group.map((kind,i)=>{
          const Icon=(module?moduleIcons:icons)[i];
          return <button key={kind} title={describe(language,kind)} tabIndex={kind===current?0:-1}
          aria-pressed={kind===current} onClick={()=>select(kind)}
          onKeyDown={e=>{
            const delta=({ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1})[e.key];
            if(!delta)return;
            e.preventDefault();
            const index=(i+group.length+delta)%group.length;
            select(group[index]);list.current.children[index].focus();
          }}><Icon size={17}/>{t(kind)}{current===kind&&<Check size={15}/>}</button>;
        })}
      </nav>
      <section className="studio-view">
        <div className="studio-tools">
          <strong>{t("preview")}</strong>
          <button aria-pressed={!canvas} onClick={()=>setCanvas("")}>Overlay</button>
          <button aria-pressed={!!canvas} onClick={()=>setCanvas("1920x1080")}>Stream 16:9</button>
          {simulation?<button className="studio-alert" onClick={()=>setSimulation(null)}>{t("sim")} ×</button>:<span className="studio-live">{syncing?t("loading"):t("live")}</span>}
        </div>
        <Preview source={preview} empty={preview.empty} config={config} canvas={frame}/>
        {module==="effects"&&!simulation&&<small>{t("effectsHint")}</small>}
      </section>
    </div>
    <StudioSettings {...{module,current,config,items,missing,change}}>
        <div className="studio-sim"><strong>{t("sim")}</strong>
          <div className="studio-tools">
            {simTypes.concat(["large","empty","start"],!module||module==="summary"||module==="effects"?["rate-69","rate-70","rate-71","rate-99"]:[]).map(k=><button key={k} onClick={()=>run(k)}>{k.startsWith("rate-")?k.slice(5)+"%":title(k)}</button>)}
          </div>
          {simulation&&<div className="studio-history">{simulation.history.map(a=>title(a.type)).join(" · ")}</div>}
        </div>
        {simulation&&<div className="studio-tools"><button onClick={undo}>↶ {t("undo")}</button><button onClick={()=>setSimulation(null)}>● {t("live")}</button></div>}
    </StudioSettings>
    </div>
    <StudioFooter {...{syncing,storageError,invalid,missing,module,lastCopy,url,live,showUrl,setShowUrl,feedback,copy}}/>
  </Dialog>;
}

function studioState({game,limited,standard,scores,config,username,current,module,simulation,canvas}){
  const roster=game==="ww"?withWwImages({availableCharacters:[...limited,...standard]}).availableCharacters:null;
  const source={game,limited:roster?roster.slice(0,limited.length):limited,standard:roster?roster.slice(limited.length):standard,scores,resolveEquipment:item=>resolve(game,item)};
  const items=filterOptions(source, module,current);
  const missing=config.item&&!items.some(([k])=>k===config.item);
  const props={...source,config};
  const live=measure(props);
  const visible=measure({...props,config:{...config,reserve:0,fixed:0,pulls:config.zero?"positive":config.pulls}});
  const invalid=missing||!visible||(module==="effects"&&!config.animate&&!config.luck);
  const url=location.origin+studioPath(game,username,config);
  const preview=simulation?.state||source;

  const frame=canvas?canvas.split("x").map(Number):null;

  return {source,items,missing,live,invalid,url,preview,frame};
}

function filterOptions(source,module,current){
  const {game,limited,standard,scores}=source;
  const options=module==="custom"?CounterFields(game,scores).map(x=>[x.key,x.label]):
    module==="weapons"?limited.map(source.resolveEquipment).filter(Boolean).map(x=>[x.id,x.label||x.id]):
    ["limited","standard"].includes(module)||current==="minimal"?(module==="standard"?standard:limited).map(x=>[characterKey(x),x.name||x.slug]):[];
  return Array.from(new Map(options).entries());
 }

function simulationActions(module,game){
  return module==="effects"?["win","lose","X2","X3","custom"]:
    module==="weapons"?["gear+","gear−"]:module==="limited"||module==="standard"?["+","−"]:
    module==="custom"?["X2","X3",...(game==="gi"?["blas"]:[]),"custom"]:["win","lose",...(!module?["X2","X3","+","−","gear+","gear−","limited","custom"]:[])];
 }
