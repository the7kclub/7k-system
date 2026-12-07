import {useEffect,useRef,useState,type CSSProperties,type ReactNode} from "react";
import {Link} from "@tanstack/react-router";
import {translate as t,useLanguage} from "../lib/i18n";

export type DealCard={id:string;content:ReactNode;label:string;href:string};
type Props={cards:DealCard[];columns?:number;aspect?:number;radius?:number;length?:number;tint?:string;tintInk?:string;curl?:number;motion?:boolean;children?:ReactNode;className?:string};
const SEG=24,HALF=SEG/2;
const clamp=(v:number,a=0,b=1)=>Math.min(b,Math.max(a,v));
const smooth=(v:number)=>v*v*(3-2*v);

function Face({card}:{card:DealCard}){
  return <>
    <div className="deal-face">{card.content}</div>
    <div className="deal-face deal-face--lit">{card.content}</div>
    <span className="deal-shade" style={{background:"var(--shade)",opacity:"var(--sh)"}}/>
    <span className="deal-shade" style={{background:"linear-gradient(270deg,var(--shade),transparent 45%)",opacity:"var(--edge-r)"}}/>
    <span className="deal-shade" style={{background:"linear-gradient(90deg,var(--shade),transparent 45%)",opacity:"var(--edge-l)"}}/>
  </>;
}
function Strip({card,side,k}:{card:DealCard;side:1|-1;k:number}){
  const a=side>0?.5+k/SEG:.5-(k+1)/SEG,b=1-a-1/SEG;
  const pct=(v:number)=>`calc(${(v*100).toFixed(3)}% - var(--hairline))`;
  return <div className="deal-strip" style={{width:k===0?`${100/SEG}%`:"100%",...(side>0?{left:k===0?"50%":"100%",transformOrigin:"0 50%"}:{right:k===0?"50%":"100%",transformOrigin:"100% 50%"}),transform:side>0?`rotateY(calc(var(--r) * ${k===0?.5:1}deg))`:`rotateY(calc(var(--l) * ${k===0?-.5:-1}deg))`}}>
    <div className="deal-slice" style={{left:`${(-a*SEG*100).toFixed(3)}%`,width:`${SEG*100}%`,clipPath:`inset(0 ${pct(b)} 0 ${pct(a)})`}}><Face card={card}/></div>
    {k+1<HALF&&<div className="deal-hinge"><Strip card={card} side={side} k={k+1}/></div>}
  </div>;
}

/** A timed opener over the final grid. On completion only ordinary links remain. */
export function CardDeal({cards,columns=3,aspect=.6,radius=24,length=3.6,tint="var(--brand-teal)",tintInk="var(--cal-bg)",curl=100,motion=true,children,className=""}:Props){
  useLanguage();
  const section=useRef<HTMLElement>(null),panel=useRef<HTMLDivElement>(null);
  const focusAfterSkip=useRef(false),elapsed=useRef(0);
  const [finished,setFinished]=useState(false);
  const [simple,setSimple]=useState(()=>typeof matchMedia!=="undefined"&&matchMedia("(prefers-reduced-motion: reduce)").matches);
  const staticMode=finished||simple||!motion||!cards.length;
  useEffect(()=>{
    if(!staticMode)return;
    if(focusAfterSkip.current){panel.current?.querySelector<HTMLAnchorElement>(".deal-link")?.focus({preventScroll:true});focusAfterSkip.current=false;}
    const focused=document.activeElement;
    if(focused instanceof HTMLElement&&focused.matches(".deal-link")&&section.current?.contains(focused))focused.scrollIntoView({block:"nearest"});
  },[staticMode]);
  useEffect(()=>{
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    const sync=()=>{setSimple(reduced.matches);if(reduced.matches)setFinished(true);};
    reduced.addEventListener("change",sync);sync();
    return()=>reduced.removeEventListener("change",sync);
  },[]);
  useEffect(()=>{
    if(staticMode)return;
    const pane=panel.current!;
    const list=pane.querySelector<HTMLUListElement>(".deal-cards")!;
    const els=[...list.querySelectorAll<HTMLLIElement>("[data-card]")],light=pane.querySelector<HTMLDivElement>("[data-light]")!;
    const n=els.length;
    if(!n)return;
    const START=.02,FLIGHT=n>1?(.78-START)/(1+(n-1)*.32):.76,STEP=FLIGHT*.32;
    let raf=0,then=performance.now(),running=false;
    let W=0,H=0,grid:{y:number;h:number}[]=[],side:number[]=[];
    const glow={x:0,y:0,tx:0,ty:0};
    const layout=()=>{
      W=pane.clientWidth;H=innerHeight;
      const paneRect=pane.getBoundingClientRect(),listRect=list.getBoundingClientRect();
      side=els.map((el,i)=>{
        const x=el.offsetLeft+el.offsetWidth/2-list.clientWidth/2;
        return Math.abs(x)<1?(i%2?1:-1):x<0?-1:1;
      });
      grid=els.map(el=>({y:listRect.top-paneRect.top+el.offsetTop+el.offsetHeight/2,h:el.offsetHeight}));
      pane.style.perspective=`${Math.max(900,W*1.1)}px`;
      glow.ty=Math.min(pane.clientHeight,H)*.5;
    };
    const frame=(now:number)=>{
      const delta=Math.max(0,now-then),dt=Math.min(.05,delta/1000);then=now;
      elapsed.current+=delta;
      const progress=clamp(elapsed.current/(length*1000)),P=progress*1.08;
      pane.style.setProperty("--p",progress.toFixed(4));
      let landed=0;
      els.forEach((el,i)=>{
        const g=grid[i],s=side[i],run=(P-START-i*STEP)/FLIGHT,t=clamp(run),e=1-(1-t)**1.45,u=1-e;
        const from={x:s*W*.2,y:Math.max(H,g.y)+g.h*.75-g.y},via={x:s*W*.03,y:H*.3};
        const x=u*u*from.x+2*u*e*via.x,y=u*u*from.y+2*u*e*via.y,z=Math.sin(Math.PI*t)*140;
        const v=(1-t)**1.5,rx=28*v,ry=-s*62*v**1.3,rz=-s*58*v**1.2;
        el.style.transform=`translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,${z.toFixed(1)}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`;
        el.style.opacity=t<=0?"0":"1";
        el.style.pointerEvents=t>=1?"auto":"none";
        const bend=curl*(1-t)**1.2,flat=bend<.25,link=el.firstElementChild!;
        (link.children[0] as HTMLElement).style.visibility=flat?"hidden":"";
        (link.children[1] as HTMLElement).style.visibility=flat?"":"hidden";
        el.style.setProperty("--r",(s<0?bend/HALF:bend*.08/HALF).toFixed(3));
        el.style.setProperty("--l",(s<0?bend*.08/HALF:bend/HALF).toFixed(3));
        const face=Math.cos(ry*Math.PI/180)*Math.cos(rx*Math.PI/180),edge=Math.min(.32,bend/320).toFixed(3);
        el.style.setProperty("--sh",(.35*(1-face*face)).toFixed(3));
        el.style.setProperty("--edge-r",s<0?edge:"0");el.style.setProperty("--edge-l",s<0?"0":edge);
        el.style.setProperty("--fill",(smooth(clamp(t/.55))*(1-smooth(clamp((run-.95)/.4)))).toFixed(3));
        landed+=smooth(clamp((t-.6)/.4))/n;
      });
      pane.style.setProperty("--form",(landed*(1-smooth(clamp((progress-.82)/.18)))).toFixed(3));
      const k=1-Math.exp(-dt*6);glow.x+=(glow.tx-glow.x)*k;glow.y+=(glow.ty-glow.y)*k;
      light.style.setProperty("--gx",`${(W/2+glow.x).toFixed(1)}px`);light.style.setProperty("--gy",`${glow.y.toFixed(1)}px`);
      if(progress>=1){running=false;setFinished(true);return;}
      if(!document.hidden)raf=requestAnimationFrame(frame);else running=false;
    };
    const wake=()=>{if(running||document.hidden)return;running=true;then=performance.now();raf=requestAnimationFrame(frame);};
    const onMove=(e:PointerEvent)=>{if(e.pointerType==="touch")return;const b=pane.getBoundingClientRect();glow.tx=e.clientX-b.left-b.width/2;glow.ty=e.clientY-b.top;};
    const onLeave=()=>{glow.tx=0;glow.ty=Math.min(pane.clientHeight,H)*.5;};
    const onVisibility=()=>{if(document.hidden){cancelAnimationFrame(raf);running=false;}else wake();};
    layout();const ro=new ResizeObserver(layout);ro.observe(list);ro.observe(pane);
    addEventListener("resize",layout);
    document.addEventListener("visibilitychange",onVisibility);
    pane.addEventListener("pointermove",onMove);pane.addEventListener("pointerleave",onLeave);wake();
    return()=>{cancelAnimationFrame(raf);ro.disconnect();removeEventListener("resize",layout);document.removeEventListener("visibilitychange",onVisibility);pane.removeEventListener("pointermove",onMove);pane.removeEventListener("pointerleave",onLeave);};
  },[cards.length,columns,aspect,length,curl,staticMode]);
  return <section ref={section} className={`card-deal ${className}`} data-mode={staticMode?"static":"animated"} style={{"--deal-columns":columns,"--deal-aspect":1/aspect,"--tint":tint,"--tint-ink":tintInk,"--radius":`${radius}px`,"--shade":"var(--cal-bg)","--p":0,"--form":0} as CSSProperties}>
      {!staticMode&&<button type="button" className="deal-skip" onClick={()=>{focusAfterSkip.current=true;setFinished(true);}}>{t("Картуудыг шууд харах")} <span aria-hidden="true">→</span></button>}
    <div ref={panel} className="deal-panel">
      {children&&<div className="deal-heading">{children}</div>}
      <div data-light className="deal-light" aria-hidden="true"/>
      <ul className="deal-cards" aria-label={t("Клубын хэсгүүд")} onFocusCapture={()=>{if(!staticMode)setFinished(true);}}>
        {cards.map(card=><li key={card.id} data-card>
          {(()=>{const body=<><div className="deal-strips" aria-hidden="true" inert>{!staticMode&&<><Strip card={card} side={1} k={0}/><Strip card={card} side={-1} k={0}/></>}</div><div className="deal-flat" aria-hidden="true" inert><Face card={card}/></div></>;
            return card.href.startsWith("/")?<Link className="deal-link" to={card.href} aria-label={card.label}>{body}</Link>:<a className="deal-link" href={card.href} aria-label={card.label}>{body}</a>;
          })()}
        </li>)}
      </ul>
    </div>
  </section>;
}
export default CardDeal;
