import {useEffect, useId, useRef, useState, type ReactNode} from "react";

/** Transient calendar controls. Filters themselves remain in the route. */
export function CalendarPopover({label, icon, iconOnly=false, active=false, children}:{
  label:string; icon:ReactNode; iconOnly?:boolean; active?:boolean;
  children:(close:()=>void)=>ReactNode;
}) {
  const [open,setOpen]=useState(false);
  const root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null);
  const id=useId();
  const close=()=>{setOpen(false);trigger.current?.focus();};
  useEffect(()=>{
    if(!open)return;
    root.current?.querySelector<HTMLElement>(".cal-popover-panel button:not(:disabled), .cal-popover-panel a")?.focus();
    const outside=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))setOpen(false);};
    document.addEventListener("pointerdown",outside);
    return()=>document.removeEventListener("pointerdown",outside);
  },[open]);
  return <div className="cal-popover" ref={root}
    onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setOpen(false);}}
    onKeyDown={event=>{if(event.key==="Escape"&&open){event.preventDefault();event.stopPropagation();close();}}}>
    <button ref={trigger} type="button" className={iconOnly?"rc-icon cal-icon-control":"rc-button cal-filter-trigger"}
      aria-label={label} aria-haspopup="dialog" aria-expanded={open} aria-controls={id}
      data-tooltip={iconOnly?label:undefined} data-active={active}
      onClick={()=>setOpen(value=>!value)}>{icon}{!iconOnly&&<span>{label}</span>}</button>
    {open&&<div id={id} className="cal-popover-panel" role="dialog" aria-label={label}>{children(close)}</div>}
  </div>;
}

export function CalendarIcon({name}:{name:"grid"|"list"|"search"|"filter"|"more"}) {
  const paths={
    grid:<><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
    list:<><path d="M8 5h13M8 12h13M8 19h13"/><path d="M3 5h.01M3 12h.01M3 19h.01"/></>,
    search:<><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>,
    filter:<><path d="M3 6h18M3 18h18"/><circle cx="8" cy="6" r="3"/><circle cx="16" cy="18" r="3"/></>,
    more:<><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
