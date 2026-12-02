import {useEffect,useId,useRef,useState} from "react";
import {AnimatePresence,motion,useReducedMotion} from "framer-motion";
import {useLanguage,translate as t} from "../lib/i18n";
import {MemberAvatar} from "./MemberBasics";
import {ProfileAction} from "./ProfileAction";
import type {Medal} from "../server/member-types";

function MedalImage({medal}:{medal:Medal}){
  const [failed,setFailed]=useState(false);
  useEffect(()=>setFailed(false),[medal.imageUrl]);
  return medal.imageUrl&&!failed?<img src={medal.imageUrl} alt="" onError={()=>setFailed(true)} draggable={false}/>:<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m17 6 15 22L47 6M24 6l8 12 8-12"/><circle cx="32" cy="41" r="17"/><path d="m32 31 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z"/></svg>;
}
export interface MedalOrbitProps {name:string;avatarUrl:string|null;medals:Medal[];activeId?:number;onSelect:(id:number,replace?:boolean)=>void;onEdit?:(medal:Medal)=>void}

/** The portrait stays still while members select medals around it. */
export function MedalOrbit({name,avatarUrl,medals,activeId,onSelect,onEdit}:MedalOrbitProps){
  useLanguage();const reduced=useReducedMotion(),label=useId(),help=useId();
  const stage=useRef<HTMLDivElement>(null),drag=useRef<{id:number;x:number;y:number}|null>(null),suppressClickUntil=useRef(0);
  const [compact,setCompact]=useState(false);
  const found=medals.findIndex(m=>m.id===activeId),index=found<0?0:found,selected=medals[index];
  const rotation=useRef({index,turn:index,count:medals.length});
  if(rotation.current.count!==medals.length)rotation.current={index,turn:index,count:medals.length};
  else if(rotation.current.index!==index){
    let delta=index-rotation.current.index;
    if(Math.abs(delta)>medals.length/2)delta-=Math.sign(delta)*medals.length;
    rotation.current={index,turn:rotation.current.turn+delta,count:medals.length};
  }
  useEffect(()=>{const el=stage.current;if(!el)return;const observer=new ResizeObserver(([entry])=>setCompact(entry.contentRect.width<400));observer.observe(el);return()=>observer.disconnect();},[]);
  const cap=compact?6:8,visible=medals.length<=cap?medals:Array.from({length:cap},(_,slot)=>medals[(index+slot-Math.floor(cap/2)+medals.length)%medals.length]);
  const navigate=(direction:number)=>{if(medals.length>1)onSelect(medals[(index+direction+medals.length)%medals.length].id);};
  const transition=reduced?{duration:0}:{type:"spring" as const,stiffness:150,damping:22};
  return <div className="medal-orbit" role="region" aria-roledescription={t("Тойрог үзүүлэн")} aria-labelledby={label} onKeyDown={e=>{if(e.altKey||e.ctrlKey||e.metaKey||!['ArrowLeft','ArrowRight'].includes(e.key)||medals.length<2)return;e.preventDefault();navigate(e.key==='ArrowRight'?1:-1);}}>
    <span id={label} className="medal-orbit-label">{t("Медалиуд")}</span>
    <span id={help} className="medal-orbit-label">{t("Медалиа дарж сонгоно. Чирж эсвэл гарын сумаар бусад медаль руу шилжинэ.")}</span>
    <div className="medal-orbit-stage" ref={stage} tabIndex={medals.length>1?0:undefined} aria-describedby={help}
      onPointerDown={e=>{if(e.isPrimary&&e.button===0)drag.current={id:e.pointerId,x:e.clientX,y:e.clientY};}}
      onPointerCancel={()=>{drag.current=null;}}
      onPointerUp={e=>{const start=drag.current;drag.current=null;if(!start||start.id!==e.pointerId)return;const dx=e.clientX-start.x,dy=e.clientY-start.y;if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.2){suppressClickUntil.current=performance.now()+350;navigate(dx<0?1:-1);}}}
      onClickCapture={e=>{if(e.detail>0&&performance.now()<suppressClickUntil.current){e.preventDefault();e.stopPropagation();}}}>
      <div className="medal-orbit-track" aria-hidden="true"/>
      <div className="medal-orbit-center" role="img" aria-label={`${t("Профайлын зураг")} · ${name}`}><MemberAvatar name={name} src={avatarUrl} large/></div>
      {visible.map((medal,slot)=>{
        const i=medals.indexOf(medal);
        const angle=medals.length<=cap?(i-rotation.current.turn)*360/medals.length:(slot-Math.floor(cap/2))*360/cap;
        return <motion.div className="medal-orbit-position" key={medal.id} animate={{rotate:angle}} transition={transition}>
          <div className="medal-orbit-radius"><motion.button type="button" className="medal-orbit-thumb" aria-label={t("Медаль сонгох: {0}",medal.raceName||medal.title)} aria-pressed={i===index} onClick={()=>onSelect(medal.id)} animate={{rotate:-angle}} transition={transition} whileHover={reduced?undefined:{scale:1.1}} whileTap={reduced?undefined:{scale:.96}}><MedalImage medal={medal}/></motion.button></div>
        </motion.div>;
      })}
    </div>
    {selected&&<div className="medal-orbit-selection" aria-live="polite">
      <AnimatePresence mode="wait" initial={false}><motion.div key={selected.id} className="medal-orbit-caption" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:reduced?0:.15}}><h3>{selected.raceName||selected.title}</h3>{(selected.earnedYear||selected.earnedOn)&&<time dateTime={String(selected.earnedYear??selected.earnedOn?.slice(0,4))}>{selected.earnedYear??selected.earnedOn?.slice(0,4)}</time>}</motion.div></AnimatePresence>
      {onEdit&&<ProfileAction icon="edit" label={t("Медаль засах")} onClick={()=>onEdit(selected)}/>}
    </div>}
  </div>;
}
