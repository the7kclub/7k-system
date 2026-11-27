import {useLanguage as useSiteLanguage, translate as uiText} from "../lib/i18n";
import {useEffect,useLayoutEffect,useRef,useState,type KeyboardEvent} from 'react';
import {Link} from '@tanstack/react-router';
import {createSoftGlass} from './soft-tabs-glass';
export type SoftIcon='home'|'calendar'|'sun'|'rings'|'pin'|'shop'|'user';
export interface SoftTab {id:string;label:string;icon:SoftIcon;to?:'/'|'/events'|'/calendar'|'/races'|'/community'|'/profile';href?:string}
interface Account {to:"/login"|"/profile";label:string;ariaLabel:string;next:string;loading:boolean}
interface Props {tabs:SoftTab[];value:string;className?:string}
type Segment={t0:number;from:number;to:number;v0:number};
// Analytic selection spring from the supplied Soft Tabs (w=12.5, z=.66).
function springAt(s:Segment,t:number):[number,number]{const dt=Math.max(0,t-s.t0),w=12.5,z=.66,a=z*w,wd=w*Math.sqrt(1-z*z),x=s.from-s.to,b=(s.v0+a*x)/wd,e=Math.exp(-a*dt),c=Math.cos(wd*dt),n=Math.sin(wd*dt);return [s.to+e*(x*c+b*n),e*((-a*x+b*wd)*c+(-a*b-x*wd)*n)];}
export function SoftTabIcon({name}:{name:SoftIcon}){
  useSiteLanguage();return <svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="4.3" strokeLinecap="round" strokeLinejoin="round">{name==='home'?<path d="M6.4 21.4 24 6.6l17.6 14.8v17.2c0 2-1.4 3.4-3.4 3.4h-7.8V30.2H17.6V42H9.8c-2 0-3.4-1.4-3.4-3.4Z"/>:name==='calendar'?<><rect x="6" y="9" width="36" height="33" rx="6"/><path d="M6 20h36M15 5v9M33 5v9M16 29h1m13 0h1m-15 7h1m13 0h1"/></>:name==='sun'?<><circle cx="24" cy="24" r="8.2"/>{Array.from({length:8},(_,i)=>{const a=i*Math.PI/4;return <path key={i} d={`M${24+Math.cos(a)*15.2} ${24+Math.sin(a)*15.2}L${24+Math.cos(a)*20.6} ${24+Math.sin(a)*20.6}`}/>;})}</>:name==='rings'?<>{[[15.35,9.02],[32.65,9.02],[6.7,24],[24,24],[41.3,24],[15.35,38.98],[32.65,38.98]].map(([x,y],i)=><circle key={i} cx={x} cy={y} r="5.5"/>)}</>:name==='pin'?<><path d="M24 43.2S9.6 30.6 9.6 19.6C9.6 11.3 16 5.2 24 5.2s14.4 6.1 14.4 14.4c0 11-14.4 23.6-14.4 23.6Z"/><circle cx="24" cy="19.4" r="5.3"/></>:name==='shop'?<><path d="M10 16h28l3 26H7Z"/><path d="M16 18V13a8 8 0 0 1 16 0v5"/></>:<><circle cx="24" cy="15.8" r="9"/><path d="M7.4 42.4c1.2-8.8 8-13.8 16.6-13.8s15.4 5 16.6 13.8"/></>}</svg>;}
export function SoftTabs({tabs,value,className=''}:Props){
  useSiteLanguage();
 const root=useRef<HTMLDivElement>(null),bar=useRef<HTMLDivElement>(null),scroll=useRef<HTMLDivElement>(null),well=useRef<HTMLSpanElement>(null),links=useRef<(HTMLAnchorElement|null)[]>([]),segment=useRef<Segment>({t0:0,from:0,to:0,v0:0});
 const reduced=useReducedMotion();const [layout,setLayout]=useState(0);
 const selected=tabs.findIndex(t=>t.id===value);

 useLayoutEffect(()=>{const el=bar.current;if(!el)return;const ro=new ResizeObserver(()=>setLayout(v=>v+1));ro.observe(el);return()=>ro.disconnect();},[]);
 useLayoutEffect(()=>{
  const el=links.current[selected],highlight=well.current;if(!el||!highlight){if(highlight)highlight.hidden=true;return;}highlight.hidden=false;
  const now=performance.now()/1000,old=segment.current,[x,v]=springAt(old,now),width=el.offsetWidth-3,target=el.offsetLeft+1.5;
  highlight.style.width=`${width}px`;segment.current={t0:now,from:old.t0?x:target,to:target,v0:old.t0?v:0};
  const outer=scroll.current;if(outer){const max=Math.max(0,outer.scrollWidth-outer.clientWidth);outer.scrollTo({left:Math.min(max,Math.max(0,el.offsetLeft-outer.clientWidth/2+el.offsetWidth/2)),behavior:'instant'});}
  let raf=0;const frame=()=>{const [position,velocity]=reduced?[target,0]:springAt(segment.current,performance.now()/1000),speed=Math.min(1,Math.abs(velocity)/(Math.max(el.offsetWidth,1)*7));highlight.style.transform=`translate3d(${position}px,0,0) scale(${1+.1*speed},${1-.075*speed})`;if(!document.hidden&&(Math.abs(position-target)>.02||Math.abs(velocity)>.03))raf=requestAnimationFrame(frame);};frame();document.addEventListener('visibilitychange',frame);return()=>{cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',frame);};
 },[selected,layout,reduced]);
 const key=(e:KeyboardEvent<HTMLAnchorElement>,i:number)=>{let to=-1;if(e.key==='ArrowRight'||e.key==='ArrowDown')to=(i+1)%tabs.length;else if(e.key==='ArrowLeft'||e.key==='ArrowUp')to=(i-1+tabs.length)%tabs.length;else if(e.key==='Home')to=0;else if(e.key==='End')to=tabs.length-1;else if(e.key===' '){e.preventDefault();e.currentTarget.click();return;}if(to>=0){e.preventDefault();links.current[to]?.focus();}};
 return <div className={`soft-tabs ${className}`} ref={root} data-motion={reduced?'reduced':'normal'}>
  <div className="soft-tabs-shell"><nav className="soft-tabs-scroll" aria-label={uiText("Клубын хэсгүүд")} ref={scroll}><div className="soft-tabs-bar" ref={bar}><span className="soft-tabs-well" ref={well} aria-hidden="true"/>{tabs.map((tab,i)=>{const content=<><span className="soft-tab-icon"><SoftTabIcon name={tab.icon}/></span><span className="soft-tab-label">{tab.label}</span></>;const props={className:'soft-tab',onKeyDown:(e:KeyboardEvent<HTMLAnchorElement>)=>key(e,i),ref:(el:HTMLAnchorElement|null)=>{links.current[i]=el;},'aria-label':tab.label};return tab.href?<a key={tab.id} href={tab.href} {...props}>{content}</a>:<Link key={tab.id} to={tab.to!} {...props} activeOptions={{exact:tab.to==='/',includeSearch:false}} aria-current={selected===i?'page':undefined}>{content}</Link>;})}</div></nav></div>

 </div>;
}

function useReducedMotion(){
 const [reduced,setReduced]=useState(false);
 useEffect(()=>{const media=matchMedia('(prefers-reduced-motion: reduce)'),update=()=>setReduced(media.matches);update();media.addEventListener('change',update);return()=>media.removeEventListener('change',update);},[]);
 return reduced;
}
export function SoftAccountLink({account,className=''}:{account:Account;className?:string}){
  useSiteLanguage();
 const root=useRef<HTMLAnchorElement>(null),canvas=useRef<HTMLCanvasElement>(null);
 const reduced=useReducedMotion();
 const [fallback,setFallback]=useState(false),[pressed,setPressed]=useState(false),[hover,setHover]=useState(false),[shine,setShine]=useState(-100);
 useEffect(()=>{
  const cv=canvas.current,el=root.current;if(!cv||!el)return;let renderer:ReturnType<typeof createSoftGlass>=null;try{renderer=createSoftGlass(cv,el);}catch{}if(!renderer){setFallback(true);return;}setFallback(false);
  let raf=0,visible=true;const frame=()=>{raf=0;if(!visible||document.hidden)return;const t=performance.now()/1000;renderer?.draw(reduced?0:t,pressed?1:0,hover?1:0,reduced?-100:t-shine);if(!reduced)raf=requestAnimationFrame(frame);};
  const kick=()=>{if(!raf)raf=requestAnimationFrame(frame);};const lost=(e:Event)=>{e.preventDefault();setFallback(true);cancelAnimationFrame(raf);};const observer=new IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);if(visible)kick();else {cancelAnimationFrame(raf);raf=0;}});observer.observe(el);const resize=new ResizeObserver(kick);resize.observe(cv);cv.addEventListener('webglcontextlost',lost);document.addEventListener('visibilitychange',kick);kick();return()=>{cancelAnimationFrame(raf);renderer?.destroy();observer.disconnect();resize.disconnect();cv.removeEventListener('webglcontextlost',lost);document.removeEventListener('visibilitychange',kick);};
 },[pressed,hover,shine,reduced]);
 return (
  <Link className={`soft-tabs-account ${className}`} ref={root} to={account.to} search={account.to==="/login"?{next:account.next}:undefined} aria-label={account.ariaLabel} aria-busy={account.loading} onClick={()=>setShine(performance.now()/1000)} onPointerDown={()=>setPressed(true)} onPointerUp={()=>setPressed(false)} onPointerCancel={()=>setPressed(false)} onPointerEnter={e=>{if(e.pointerType==='mouse'){setHover(true);setShine(performance.now()/1000);}}} onPointerLeave={()=>{setPressed(false);setHover(false);}} onKeyDown={e=>{if(e.key===' '){e.preventDefault();e.currentTarget.click();}}} onKeyUp={()=>setPressed(false)}>
   <span className="soft-glass-fallback" aria-hidden="true"/><canvas className="soft-glass-canvas" ref={canvas} aria-hidden="true" hidden={fallback}/><span className="soft-account-content"><span className="soft-tab-icon"><SoftTabIcon name="user"/></span><span className="soft-tab-label">{account.label}</span></span>
  </Link>
 );
}
