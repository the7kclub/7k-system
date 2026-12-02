import {useEffect,useId,useRef,useState} from "react";
import {AnimatePresence,motion,useReducedMotion} from "framer-motion";
import {useLanguage,translate as t} from "../lib/i18n";
import {fullDate} from "../lib/format";
import type {Medal} from "../server/member-types";

function MedalImage({medal}:{medal:Medal}){
  const [failed,setFailed]=useState(false);
  useEffect(()=>setFailed(false),[medal.imageUrl]);
  return medal.imageUrl&&!failed?<img src={medal.imageUrl} alt="" onError={()=>setFailed(true)} draggable={false}/>:<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m17 6 15 22L47 6M24 6l8 12 8-12"/><circle cx="32" cy="41" r="17"/><path d="m32 31 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z"/></svg>;
}
export interface MedalOrbitProps {medals:Medal[];activeId?:number;onSelect:(id:number,replace?:boolean)=>void;onEdit?:(medal:Medal)=>void;onDelete?:(medal:Medal)=>void;suspended?:boolean}

/** The selected medal lives in the route; local state is only animation/playback. */
export function MedalOrbit({medals,activeId,onSelect,onEdit,onDelete,suspended=false}:MedalOrbitProps){
  useLanguage();const reduced=useReducedMotion(),label=useId();
  const stage=useRef<HTMLDivElement>(null);
  const [compact,setCompact]=useState(false),[hovered,setHovered]=useState(false),[focused,setFocused]=useState(false),[paused,setPaused]=useState(false),[hidden,setHidden]=useState(()=>document.hidden);
  const found=medals.findIndex(m=>m.id===activeId),index=found<0?0:found,selected=medals[index];
  const rotation=useRef({index,turn:index,count:medals.length});
  if(rotation.current.count!==medals.length)rotation.current={index,turn:index,count:medals.length};
  else if(rotation.current.index!==index){
    let delta=index-rotation.current.index;
    if(Math.abs(delta)>medals.length/2)delta-=Math.sign(delta)*medals.length;
    rotation.current={index,turn:rotation.current.turn+delta,count:medals.length};
  }
  useEffect(()=>{const el=stage.current;if(!el)return;const observer=new ResizeObserver(([entry])=>setCompact(entry.contentRect.width<400));observer.observe(el);return()=>observer.disconnect();},[]);
  useEffect(()=>{const changed=()=>setHidden(document.hidden);document.addEventListener("visibilitychange",changed);return()=>document.removeEventListener("visibilitychange",changed);},[]);
  const playing=medals.length>1&&!suspended&&!paused&&!hovered&&!focused&&!hidden&&!reduced;
  useEffect(()=>{if(!playing)return;const timer=window.setTimeout(()=>onSelect(medals[(index+1)%medals.length].id,true),5000);return()=>window.clearTimeout(timer);},[playing,index,medals,onSelect]);
  if(!selected)return null;
  const cap=compact?6:8,visible=medals.length<=cap?medals: Array.from({length:cap},(_,slot)=>medals[(index+slot-Math.floor(cap/2)+medals.length)%medals.length]);
  const navigate=(direction:number)=>onSelect(medals[(index+direction+medals.length)%medals.length].id);
  const transition=reduced?{duration:0}:{type:"spring" as const,stiffness:150,damping:22};
  return <div className="medal-orbit" role="region" aria-roledescription={t("Тойрог үзүүлэн")} aria-labelledby={label} onMouseEnter={()=>setHovered(true)} onMouseLeave={()=>setHovered(false)} onFocusCapture={()=>setFocused(true)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget))setFocused(false);}} onKeyDown={e=>{if(e.altKey||e.ctrlKey||e.metaKey||!['ArrowLeft','ArrowRight'].includes(e.key)||medals.length<2)return;e.preventDefault();navigate(e.key==='ArrowRight'?1:-1);}}>
    <span id={label} className="medal-orbit-label">{t("Медалиуд")}</span>
    <div className="medal-orbit-stage" ref={stage} data-single={medals.length===1}>
      <div className="medal-orbit-track" aria-hidden="true"/>
      <AnimatePresence mode="wait" initial={false}>
        <motion.article key={selected.id} className="medal-orbit-card" initial={{opacity:0,scale:.92,y:8}} animate={{opacity:1,scale:1,y:0}} exit={{opacity:0,scale:.92,y:-8}} transition={reduced?{duration:0}:{duration:.18}} aria-live={playing?"off":"polite"} aria-atomic="true">
          <div className="medal-orbit-feature"><MedalImage key={selected.id} medal={selected}/></div>
          <h3>{selected.title}</h3>
          {selected.raceName&&<p className="medal-orbit-race">{selected.raceName}</p>}
          {selected.distance&&<p className="medal-orbit-distance">{selected.distance}</p>}
          {selected.earnedOn&&<time dateTime={selected.earnedOn} aria-label={fullDate(selected.earnedOn)}>{compact?selected.earnedOn.replaceAll("-","."):fullDate(selected.earnedOn)}</time>}
        </motion.article>
      </AnimatePresence>
      {medals.length>1&&visible.map((medal,slot)=>{
        const i=medals.indexOf(medal);
        let angle=medals.length<=cap?(i-rotation.current.turn)*360/medals.length:(slot-Math.floor(cap/2))*360/cap;
        // Five items use five of the six compact slots, leaving room at the bottom.
        if(compact&&medals.length===5)angle=((i-index+7)%5-2)*60;
        return <motion.div className="medal-orbit-position" key={medal.id} animate={{rotate:angle}} transition={transition}>
          <div className="medal-orbit-radius"><motion.button type="button" className="medal-orbit-thumb" aria-label={t("Медаль сонгох: {0}",medal.title)} aria-pressed={i===index} onClick={()=>onSelect(medal.id)} animate={{rotate:-angle}} transition={transition} whileHover={reduced?undefined:{scale:1.1}} whileTap={reduced?undefined:{scale:.96}}><MedalImage medal={medal}/></motion.button></div>
        </motion.div>;
      })}
    </div>
    <div className="medal-orbit-controls">
      {medals.length>1&&<button type="button" className="btn btn-quiet" onClick={()=>navigate(-1)} aria-label={t("Өмнөх медаль")}>←</button>}
      <p className="medal-orbit-counter">{index+1} / {medals.length}</p>
      {medals.length>1&&<button type="button" className="btn btn-quiet" onClick={()=>navigate(1)} aria-label={t("Дараагийн медаль")}>→</button>}
    </div>
    {medals.length>1&&<div className="medal-orbit-progress" aria-label={t("Медаль сонгох")}>{visible.map(m=><button type="button" key={m.id} aria-label={t("Медаль сонгох: {0}",m.title)} aria-pressed={m.id===selected.id} onClick={()=>onSelect(m.id)}><span/></button>)}</div>}
    <div className="medal-orbit-actions">
      {onEdit&&<button type="button" className="link" onClick={()=>onEdit(selected)}>{t("Засах")}</button>}
      {onDelete&&<button type="button" className="link" onClick={()=>onDelete(selected)}>{t("Устгах")}</button>}
      {medals.length>1&&!reduced&&<button type="button" className="link" aria-pressed={paused} onClick={()=>setPaused(!paused)}>{paused?t("Автоматаар солих"):t("Автомат солилтыг зогсоох")}</button>}
    </div>
  </div>;
}
