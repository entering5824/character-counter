import {useState,useEffect,useRef,useLayoutEffect} from "react";
import Dialog from "@/shared/components/Dialog.jsx";
import {language,languages} from "@/shared/i18n/language.js";
import {equipmentFor as resolve,withWwImages} from "../core/studioCatalog.js";
import {characterKey} from "../core/obsPresentation.js";
import {presets,modules,normalize,studioPath,ranges,locales,dimensions,studioScaleMin,displayScale,sourceScale} from "../core/studio.js";
import {label,describe} from "../core/studioText.js";
import {readStudio,mergeStudio,importScene} from "../core/studioProfiles.js";
import {simulate} from "../core/studioSimulation.js";
import StudioOverlay,{OverlayPlan,CounterFields} from "../layouts/StudioOverlay.jsx";
import "../styles/ObsScreen.css";
import "../styles/ObsChoice.css";

const t=k=>label(language,k);
const tr=(vi,en)=>language==="vi"?vi:en;
const defaults=lang=>normalize({lang,density:"tight",gap:6,auto:1,fixed:1,clean:1,reserve:1,pulls:"all"});
const measure=props=>dimensions(OverlayPlan(props,"measure"),props.config.scale);
const size=d=>d?.join(" × ")||"—";
const controls={
  auto:["Tự xếp cột","Auto columns"],reserve:["Giữ chỗ thẻ ẩn","Reserve hidden cards"],
  hideBadge:["Ẩn huy hiệu 0","Hide zero badges"],clean:["Ẩn thông báo tải và lỗi trên sóng","Hide loading and errors on stream"],
  fixed:["Dành chỗ cho bộ đếm","Reserve counters"],weaponNames:["Tên vũ khí kèm theo","Paired weapon names"],
  warn:["Báo trễ trên sóng","Show sync warning on stream"],
  slots:["Số ô dự phòng","Minimum slots"],start:["Bắt đầu từ 0","Start at zero"],
  "gear+":["Vũ khí +","Weapon +"],"gear−":["Vũ khí −","Weapon −"],
};
const title=k=>controls[k]?controls[k][language==="vi"?0:1]:t(k);

function Preview({source,config,empty,canvas,zoom,bg}){
  const ref=useRef(null);
  const [scale,setScale]=useState(1);
  const [width,height]=canvas||[0,0];
  useLayoutEffect(()=>{
    if(!width)return;
    const observer=new ResizeObserver(([entry])=>{
      setScale(Math.min(entry.contentRect.width/width,entry.contentRect.height/height));
    });
    observer.observe(ref.current);
    return ()=>observer.disconnect();
  },[width,height]);
  return <div ref={ref} className={"studio-stage "+bg} inert>
    <div className={"studio-frame "+bg} style={{width:width||"100%",height:height||"100%",transform:"scale("+(width?scale:1)*zoom+")",backgroundImage:bg==="game"?"url(/backgrounds/"+source.game+".webp)":undefined}}>
      {empty?t("empty"):<StudioOverlay {...source} config={config} preview/>}
    </div>
  </div>;
}

function Range({field,value:stored,onChange:save}){
  const isScale=field==="scale";
  const value=isScale?displayScale(stored):stored;
  const onChange=n=>{if(n!==value)save(isScale?sourceScale(n):n)};
  const [min,max]=isScale?[studioScaleMin,100]:field==="slots"?[0,12]:ranges[field];
  return <label className="studio-range">{title(field)}
    <input type="range" min={min} max={max} value={value} onChange={e=>onChange(+e.target.value)}/>
    <input aria-label={title(field)+" #"} type="number" min={min} max={max} key={value} defaultValue={value}
      onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur()}}
      onBlur={e=>{const n=Number(e.target.value);if(e.target.value&&Number.isInteger(n)&&n>=min&&n<=max)onChange(n);else e.target.value=String(value)}}/>
  </label>;
}

function ContentSettings({module,current,config,check,art,change}){
  return (<details><summary>{tr("Thành phần","Content")}</summary>
          {!module&&["summary","limited","weapons","standard","custom"].filter(k=>k!=="standard"||!["compact-columns","compact-limited"].includes(current)).map(check)}
          {(module==="summary"||!module&&!!config.summary)&&["win","lose","rate"].map((k,i)=><label key={k}><input type="checkbox" checked={!!(config.statsMask&(1<<i))} disabled={config.statsMask===(1<<i)} onChange={()=>change({statsMask:config.statsMask^(1<<i)})}/> {t(k)}</label>)}
          {!module&&!!config.custom&&<>
            {check("fixed")}
            <label>{t("custom")}<select value={config.pulls} onChange={e=>change({pulls:e.target.value,fixed:e.target.value==="all"?1:0})}>
              <option value="positive">{tr("Có kết quả","Positive")}</option><option value="all">{t("all")}</option>
            </select></label>
          </>}
          {(!!art||module==="custom")&&check("zero")}
          {!!config.zero&&(!!art||module==="custom")&&check("reserve")}
          {!!art&&<>{check("hideBadge")}{check("names")}{!module&&!!config.weapons&&!!config.limited&&current!=="split"&&check("weaponNames")}</>}
          {check("animate")}{check("luck")}
        </details>);
}

function LayoutSettings({module,config,art,stats,field,grid,check}){
  return (<details><summary>{tr("Kích thước & bố trí","Size & layout")}</summary>
          {!!art&&field("art")}{(!!stats||!!config.names||!!config.weaponNames)&&field("font")}{!!art&&field("badge")}
          {module!=="effects"&&(!config.item||!module)&&field("gap")}
          {!module&&["vertical","horizontal"].includes(config.layout)&&check("auto")}
          {grid&&<>{check("auto")}{!config.auto&&field("columns")}{field("slots")}</>}
          {field("opacity")}
        </details>);
}

function SavedScenes({game,config,save,saved,select,url,setFeedback}){
  const [link,setLink]=useState("");
  const [profile,setProfile]=useState("");
  return (<details><summary>{tr("Cấu hình đã lưu","Saved scenes")}</summary>
          <input aria-label={tr("Tên nguồn","Source name")} placeholder={tr("Tên nguồn","Source name")} value={profile} maxLength={60} onChange={e=>setProfile(e.target.value)}/>
          <button disabled={!profile.trim()||saved.scenes.some(s=>s.name===profile.trim())} onClick={()=>{save({...saved,scenes:[...saved.scenes,{name:profile.trim(),config}]});setProfile("")}}>{tr("Lưu bản sao","Save copy")}</button>
          {saved.scenes.map((s,i)=><div className="studio-tools" key={s.name}><button onClick={()=>{const c=normalize(s.config);select(c.module||c.layout,c)}}>{s.name}</button><button aria-label={t("close")+" "+s.name} onClick={()=>save({...saved,scenes:saved.scenes.filter((_,j)=>j!==i)})}>×</button></div>)}
          <input aria-label="Import URL" placeholder="https://…/obs/…" value={link} onChange={e=>setLink(e.target.value)}/>
          <button onClick={()=>{
            try{const c=importScene(link,game);if(c){select(c.module||c.layout,c);setLink("");return}}catch{/* invalid link */}
            setFeedback({url,text:tr("URL không hợp lệ hoặc khác game","Invalid URL or game")});
          }}>{tr("Nhập cấu hình từ URL","Import URL settings")}</button>
        </details>);
}

function StudioSettings({module,current,config,items,missing,change,game,save,saved,select,url,setFeedback,setSimulation,previous,compare,setCompare}){
  const {profiles}=saved;
  const statsOnly=module==="summary"||module==="custom";
  const art=!statsOnly&&module!=="effects"&&(module||config.limited||config.weapons||config.standard);
  const stats=statsOnly||(!module&&(config.summary||config.custom));
  const grid=module?config.flow==="grid"&&!config.item&&module!=="effects"&&(module==="summary"||items.length>1):["compact","compact-limited","grid","centered","split"].includes(current);
  const field=k=><Range key={k} field={k} value={config[k]} onChange={v=>change({[k]:v})}/>;
  const check=k=><label key={k}><input type="checkbox" checked={!!config[k]} onChange={e=>change({[k]:+e.target.checked})}/> {title(k)}</label>;
  return (<section className="studio-settings">
        {field("scale")}
        {module!=="effects"&&<label>{tr("Mật độ","Density")}<select value={config.density} onChange={e=>change({density:e.target.value,gap:{normal:10,tight:6,mini:3}[e.target.value]})}>
          <option value="normal">{tr("Thoải mái","Roomy")}</option><option value="tight">{tr("Gọn","Compact")}</option><option value="mini">{tr("Siêu gọn","Dense")}</option>
        </select></label>}
        {module&&module!=="effects"&&<label>{tr("Hướng hiển thị","Direction")}<select value={config.flow} onChange={e=>change({flow:e.target.value})}>{["row","column","grid"].map((k,i)=><option key={k} value={k}>{t(["horizontal","vertical","grid"][i])}</option>)}</select></label>}
        {(!!items.length||missing)&&<label>{current==="minimal"?tr("Ghim nhân vật","Pin character"):t(module)}
          <select value={config.item} onChange={e=>change({item:e.target.value})}>
            <option value="">{current==="minimal"?tr("Thẻ đầu tiên","First card"):t("all")}</option>
            {missing&&<option disabled value={config.item}>⚠ {config.item}</option>}
            {items.map(([k,v])=><option key={k} value={k}>{v}</option>)}
          </select></label>}
        <ContentSettings {...{module,current,config,check,art,change}}/>
        <LayoutSettings {...{module,config,art,stats,field,grid,check}}/>
        <details><summary>{tr("Ngôn ngữ & nguồn","Language & source")}</summary>
          <label>{t("lang")}<select value={config.lang} onChange={e=>change({lang:e.target.value})}>{locales.map(k=><option key={k} value={k}>{languages[k].name}</option>)}</select></label>
          <button onClick={()=>save({...saved,lang:config.lang,profiles:Object.fromEntries(Object.entries(profiles).map(([k,v])=>[k,{...v,lang:config.lang}]))})}>{tr("Áp dụng ngôn ngữ cho tất cả","Apply language to all")}</button>
          {check("clean")}{check("warn")}
        </details>
        <SavedScenes {...{game,config,save,saved,select,url,setFeedback}}/>
        <div className="studio-tools"><button onClick={()=>{change(defaults(saved.lang||language));setSimulation(null)}}>{t("reset")}</button>
          {previous&&<><button onClick={()=>change(previous)}>↶ {tr("Hoàn tác","Undo")}</button><button aria-pressed={compare} onClick={()=>setCompare(!compare)}>{tr("So sánh","Compare")}</button></>}
        </div>
      </section>);
}

function StudioFooter({syncing,storageError,invalid,missing,module,lastCopy,url,live,showUrl,setShowUrl,feedback,copy}){
  return (<footer className="studio-footer">
      {syncing&&<div role="alert">{tr("Đang chờ đồng bộ. OBS có thể còn hiển thị điểm cũ.","Sync pending. OBS may show earlier scores.")}</div>}
      {storageError&&<div role="alert">{tr("Không lưu được trên thiết bị. Giữ lại URL trước khi đóng.","Local save failed. Keep the URL before closing.")}</div>}
      {invalid&&<div role="alert">{missing?tr("Mục đã chọn không còn trong đội hình. Chọn lại nguồn.","Selected item missing. Choose another item."):module==="effects"?tr("Bật chuyển động hoặc may mắn cao.","Enable motion or high luck."):tr("Nguồn thật đang trống. Kiểm tra đội hình và bộ lọc số 0.","Live source empty. Check roster and zero filter.")}</div>}
      {lastCopy&&lastCopy!==url&&<div role="alert">{tr("Cấu hình đã đổi. Dán URL mới vào OBS.","Settings changed. Paste the new URL in OBS.")}</div>}
      <div className="studio-tools">
        <b>Browser Source · {size(live)}</b>
        <button aria-expanded={showUrl} onClick={()=>setShowUrl(!showUrl)}>URL</button>
        <a href={url} target="_blank" rel="noreferrer">{t("open")} ↗</a>
        <span role="status">{feedback?.url===url&&feedback.text}</span>
        <button className="studio-primary" disabled={invalid} onClick={copy}>{t("copy")}</button>
      </div>
      <input hidden={!showUrl} readOnly aria-label="Browser Source URL" value={url} onFocus={e=>e.target.select()}/>
      <details><summary>{tr("Cách thêm vào OBS","OBS setup")}</summary>
        <p>{tr("Chọn Đầy đủ cho cả đội hình hoặc Mô-đun độc lập để đặt từng nhóm riêng. Trong OBS chọn Nguồn → + → Trình duyệt. Dán URL và nhập chiều rộng, chiều cao phía trên. Khi chỉnh cấu hình, thay URL trong Thuộc tính nguồn. Điểm thật tự cập nhật.","Choose Full for the roster or Modules for separate sources. In OBS select Sources → + → Browser. Paste URL and enter the dimensions above. Replace the URL in Properties after configuration changes. Live scores update automatically.")}</p>
      </details>
    </footer>);
}

function StudioView({bg,save,saved,canvas,setCanvas,zoom,setZoom,simulation,current,compare,previous,source,preview,frame,config,simulated,ratio,simTypes,run,undo,setSimulation,module}){
  return (<section className="studio-view">
        <div className="studio-tools">
          <select aria-label={tr("Nền mẫu","Backdrop")} value={bg} onChange={e=>save({...saved,bg:e.target.value})}>{["clear","light","dark","game"].map(k=><option key={k} value={k}>{t(k)}</option>)}</select>
          <select aria-label="Canvas" value={canvas} onChange={e=>setCanvas(e.target.value)}><option value="">{tr("Chi tiết","Detail")}</option>{["1920x1080","1280x720","1080x1920","800x600"].map(s=><option key={s}>{s}</option>)}</select>
          <button aria-label={tr("Toàn màn hình","Full screen")} onClick={e=>{
            const view=e.currentTarget.closest(".studio-view");
            if(document.fullscreenElement)void document.exitFullscreen();
            else void view.requestFullscreen?.();
          }}>⛶</button>
          <button aria-label={tr("Thu nhỏ","Zoom out")} onClick={()=>setZoom(Math.max(.25,zoom-.25))}>−</button><button onClick={()=>setZoom(1)}>{Math.round(zoom*100)}%</button><button aria-label={tr("Phóng to","Zoom in")} onClick={()=>setZoom(Math.min(3,zoom+.25))}>+</button>
          <strong className={simulation?"studio-alert":""}>{simulation?t("sim"):t("live")}</strong>
        </div>
        <p>{describe(language,current)} {current==="compact"&&tr("Gợi ý: bố cục đầy đủ cho đội hình, Tối giản cho góc màn hình.","Full for a roster, Minimal for a corner.")}</p>
        <div className={compare?"studio-compare":""}>
          {compare&&previous&&<div>{tr("Trước","Before")} · {size(measure({...source,config:previous}))}<Preview source={preview} empty={preview.empty} config={previous} {...{bg,zoom}} canvas={frame}/></div>}
          <Preview source={preview} empty={preview.empty} {...{config,bg,zoom}} canvas={frame}/>
        </div>
        {simulation&&<b>{t("sim")} · {size(simulated)}</b>}
        {ratio<1&&<span className="studio-alert"> ⚠ {tr("Vừa khung","Fit")} {Math.round(ratio*100)}%</span>}
        <details className="studio-sim"><summary>{t("sim")} {simulation&&"· "+simulation.history.length}</summary>
          <div className="studio-tools">
            {simTypes.concat(["large","empty","start"],!module||module==="summary"||module==="effects"?["rate-69","rate-70","rate-71","rate-99"]:[]).map(k=><button key={k} onClick={()=>run(k)}>{k.startsWith("rate-")?k.slice(5)+"%":title(k)}</button>)}
          </div>
          {simulation&&<div className="studio-history">{simulation.history.map(a=>title(a.type)).join(" · ")}</div>}
        </details>
        {simulation&&<div className="studio-tools"><button onClick={undo}>↶ {tr("Hoàn tác","Undo")}</button><button onClick={()=>setSimulation(null)}>● {t("live")}</button></div>}
      </section>);
}

export default function ObsChoice({gameId:game,username,limited,standard,scores,all,onClose,syncing=false}){
  const key="obs-studio:2:"+game+":"+username.toLowerCase();
  const [saved,setSaved]=useState(()=>readStudio(key));
  const [storageError,setStorageError]=useState(false);
  const [feedback,setFeedback]=useState(null);
  const [simulation,setSimulation]=useState(null);
  const [canvas,setCanvas]=useState("");
  const [zoom,setZoom]=useState(1);
  const [previous,setPrevious]=useState(null);
  const [compare,setCompare]=useState(false);
  const [dock,setDock]=useState(false);
  const [showUrl,setShowUrl]=useState(false);
  const [lastCopy,setLastCopy]=useState(()=>{
    try{return sessionStorage.getItem(key+":last-copy")||""}catch{return ""}
  });
  const list=useRef(null),copyId=useRef(0);
  const {current,profiles,bg}=saved;
  const module=modules.includes(current)?current:"";
  const config=normalize({...(profiles[current]||defaults(saved.lang||language)),layout:current,module});
  const {source,items,missing,live,invalid,url,preview,simulated,frame,ratio}=studioState({
    game,limited,standard,scores,config,username,current,module,simulation,canvas
  });
  const group=module?modules:presets;
  useEffect(()=>{
    const sync=e=>{
      if(e.key!==key||storageError)return;
      copyId.current++;
      setSimulation(null);
      setPrevious(null);
      setCompare(false);
      setSaved(readStudio(key));
    };
    window.addEventListener("storage",sync);
    return ()=>window.removeEventListener("storage",sync);
  },[key,storageError]);
  useLayoutEffect(()=>{
    list.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({block:"nearest",inline:"nearest"});
  },[current,dock]);
  function save(next){
    copyId.current++;
    setFeedback(null);
    const updated=mergeStudio(saved,next,storageError?{...readStudio(key),...saved}:readStudio(key));
    setSaved(updated);
    try{localStorage.setItem(key,JSON.stringify(updated));setStorageError(false)}
    catch{setStorageError(true)}
  }
  function change(patch){
    setPrevious(config);
    setCompare(false);
    const next=normalize({...config,...patch,layout:current,module});
    if(next.item!==config.item)setSimulation(null);
    save({...saved,profiles:{...profiles,[current]:next}});
  }
  function select(kind,custom=null){
    setSimulation(null);setCompare(false);setPrevious(null);setZoom(1);
    save({...saved,current:kind,[modules.includes(kind)?"lastModule":"lastPreset"]:kind,
      profiles:custom?{...profiles,[kind]:custom}:profiles});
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
  const panel=<>
    <div className="studio-tools studio-header">
      <button aria-pressed={!module} onClick={()=>select(module?saved.lastPreset:current)}>{t("presets")}</button>
      <button aria-pressed={!!module} onClick={()=>select(module?current:saved.lastModule)}>{t("modules")}</button>
      <button className="studio-dock-toggle" onClick={()=>setDock(!dock)}>{dock?tr("Mở rộng","Expand"):tr("Ghim bên phải","Dock right")}</button>
      <button onClick={onClose} aria-label={t("close")}><span>{t("close")}</span> ×</button>
    </div>
    <div className="studio-columns">
      <nav ref={list} className="studio-list" aria-label={module?t("modules"):t("presets")}>
        {group.map((kind,i)=><button key={kind} title={describe(language,kind)} tabIndex={kind===current?0:-1}
          aria-pressed={kind===current} onClick={()=>select(kind)}
          onKeyDown={e=>{
            const delta=({ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1})[e.key];
            if(!delta)return;
            e.preventDefault();
            const index=(i+group.length+delta)%group.length;
            select(group[index]);list.current.children[index].focus();
          }}><span aria-hidden="true">{current===kind?"✓":profiles[kind]?"●":"○"}</span> {t(kind)}</button>)}
      </nav>
        <StudioSettings {...{module,current,config,items,missing,change,game,save,saved,select,url,setFeedback,setSimulation,previous,compare,setCompare}}/>
        <StudioView {...{bg,save,saved,canvas,setCanvas,zoom,setZoom,simulation,current,compare,previous,source,preview,frame,config,simulated,ratio,simTypes,run,undo,setSimulation,module}}/>
    </div>
    <StudioFooter {...{syncing,storageError,invalid,missing,module,lastCopy,url,live,showUrl,setShowUrl,feedback,copy}}/>
  </>;
  const heading="OBS Studio · "+game.toUpperCase()+" / "+t(current);
  return dock?<aside className="studio-panel studio-dock" aria-label={heading}><h2>{heading}</h2>{panel}</aside>:
    <Dialog open onClose={onClose} panelClassName="studio-panel" title={heading}>{panel}</Dialog>;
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
  const simulated=preview.empty?null:simulation?measure({...preview,config}):live;
  const frame=canvas?canvas.split("x").map(Number):null;
  const fit=frame||live;
  const ratio=fit&&simulated?Math.min(1,fit[0]/simulated[0],fit[1]/simulated[1]):1;
  return {source,items,missing,live,invalid,url,preview,simulated,frame,ratio};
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
