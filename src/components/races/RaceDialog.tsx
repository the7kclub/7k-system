import {useLanguage as useSiteLanguage, translate as uiText} from "../../lib/i18n";
import {useEffect,useRef,type ReactNode} from 'react';
import {useRaceLanguage} from '../../lib/races/i18n';
export function RaceDialog({label,onClose,children}:{label:string;onClose:()=>void;children:ReactNode}){
  useSiteLanguage();
 const ref=useRef<HTMLDialogElement>(null),close=useRef(onClose);close.current=onClose;const {t}=useRaceLanguage();
 useEffect(()=>{const d=ref.current!,trigger=document.activeElement as HTMLElement|null,overflow=document.body.style.overflow;d.showModal();document.body.style.overflow='hidden';return()=>{d.close();document.body.style.overflow=overflow;requestAnimationFrame(()=>{if(trigger?.isConnected)trigger.focus();});};},[]);
 return <dialog className="rc-dialog" aria-label={label} ref={ref} onCancel={e=>{e.preventDefault();close.current();}} onClick={e=>{if(e.target===e.currentTarget){const r=e.currentTarget.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close.current();}}} onKeyDown={e=>{if(e.key!=='Tab')return;const items=[...e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),textarea:not(:disabled),[tabindex="0"]')].filter(el=>el.getClientRects().length);const first=items[0],last=items.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}}>
 <div className="rc-dialog-head"><h2>{label}</h2><button type="button" className="rc-icon" aria-label={t('close')} onClick={()=>close.current()}>✕</button></div>{children}
 </dialog>;
}
