import {useEffect,useRef,useState,type CSSProperties,type ReactNode} from "react";
import {Link} from "@tanstack/react-router";
import {translate as t,useLanguage} from "../lib/i18n";

export type DealCard={id:string;content:ReactNode;label:string;href:string};
type Props={cards:DealCard[];columns?:number;aspect?:number;radius?:number;length?:number;tint?:string;tintInk?:string;curl?:number;headroom?:number;footroom?:number;motion?:boolean;children?:ReactNode;className?:string};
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

/** Supplied 24-strip paper curl, with one real link per card and a natural-flow accessible mode. */
export function CardDeal({cards,columns=3,aspect=.6,radius=24,length=3.6,tint="var(--brand-teal)",tintInk="var(--cal-bg)",curl=100,headroom=.24,footroom=.1,motion=true,children,className=""}:Props){
  useLanguage();
  const section=useRef<HTMLElement>(null),panel=useRef<HTMLDivElement>(null);
  const focusAfterSkip=useRef(false);
  const [skipped,setSkipped]=useState(false);
  const [simple,setSimple]=useState(()=>typeof matchMedia!=="undefined"&&(matchMedia("(prefers-reduced-motion: reduce)").matches||matchMedia("(max-height: 580px)").matches));
  const staticMode=skipped||simple||!motion||!cards.length;
  useEffect(()=>{
    if(!staticMode)return;
    if(focusAfterSkip.current){panel.current?.querySelector<HTMLAnchorElement>(".deal-link")?.focus({preventScroll:true});focusAfterSkip.current=false;}
    const focused=document.activeElement;
    if(focused instanceof HTMLElement&&focused.matches(".deal-link")&&section.current?.contains(focused))focused.scrollIntoView({block:"nearest"});
  },[staticMode]);
  useEffect(()=>{
    const reduced=matchMedia("(prefers-reduced-motion: reduce)"),short=matchMedia("(max-height: 580px)");
    const sync=()=>setSimple(reduced.matches||short.matches);
    reduced.addEventListener("change",sync);short.addEventListener("change",sync);sync();
    return()=>{reduced.removeEventListener("change",sync);short.removeEventListener("change",sync);};
  },[]);
  useEffect(()=>{
    if(staticMode)return;
    const sec=section.current!,pane=panel.current!;
    const els=[...pane.querySelectorAll<HTMLLIElement>("[data-card]")],light=pane.querySelector<HTMLDivElement>("[data-light]")!;
    const n=els.length;
    if(!n)return;
    const START=.04,FLIGHT=n>1?(.8-START)/(1+(n-1)*.32):.76,STEP=FLIGHT*.32;
    const initialProgress=START+FLIGHT*1.05;
    let raf=0,then=performance.now(),P=-1,W=0,H=0,overflow=0,running=false,visible=true;
    let size={w:0,h:0},grid:{x:number;y:number}[]=[],side:number[]=[];
    let box={x:0,y:0,w:0,h:0};
    const glow={x:0,y:0,tx:0,ty:0};
    const layout=()=>{
      W=pane.clientWidth;H=pane.clientHeight;
      const phone=W<640,cols=phone?1:Math.min(columns,n),rows=Math.ceil(n/cols);
      const css=getComputedStyle(pane),gap=parseFloat(css.getPropertyValue(phone?"--s3":"--s4"));
      const pad=parseFloat(css.getPropertyValue("--pad")),max=parseFloat(css.getPropertyValue("--deal-grid-max"));
      const availW=Math.min(W-pad*2,max);
      // Keep the measured heading and skip button clear even with long translated copy.
      const heading=pane.querySelector<HTMLElement>(".deal-heading");
      const headingBottom=heading?heading.offsetTop+heading.offsetHeight+gap:H*headroom;
      const start=Math.max(H*headroom,headingBottom),availH=Math.max(H*.28,H*(1-footroom)-start);
      const colWidth=(availW-gap*(cols-1))/cols,minCard=parseFloat(css.getPropertyValue("--deal-card-min"));
      const w=phone?availW:Math.max(Math.min(minCard,colWidth),Math.min(colWidth,(availH-gap*(rows-1))/rows/aspect));
      size={w:Math.max(1,w),h:Math.max(1,w*aspect)};
      const totalW=cols*size.w+(cols-1)*gap,totalH=rows*size.h+(rows-1)*gap;
      overflow=Math.max(0,totalH-availH);
      const top=start+Math.max(0,(availH-totalH)/2)-H/2;
      side=els.map((_,i)=>cols===1?(i%2?1:-1):i%cols<cols/2?-1:1);
      grid=els.map((_,i)=>({x:-totalW/2+(i%cols)*(size.w+gap)+size.w/2,y:top+Math.floor(i/cols)*(size.h+gap)+size.h/2}));
      box={x:-totalW/2,y:top,w:totalW,h:totalH};
      els.forEach(el=>{el.style.width=`${size.w}px`;el.style.height=`${size.h}px`;el.style.margin=`${-size.h/2}px 0 0 ${-size.w/2}px`;});
      pane.style.perspective=`${Math.max(900,W*1.1)}px`;
      sec.style.height=`calc(${length} * 100svh + ${Math.round(overflow*1.6)}px)`;
      glow.ty=box.y+box.h/2;
    };
    const frame=(now:number)=>{
      const dt=Math.min(.05,(now-then)/1000);then=now;
      const rect=sec.getBoundingClientRect(),target=initialProgress+(1-initialProgress)*clamp(-rect.top/Math.max(1,rect.height-H));
      P=P<0?target:P+(target-P)*(1-Math.exp(-dt*7));
      pane.style.setProperty("--p",P.toFixed(4));
      const pt=clamp((P-(START+FLIGHT*.8))/(.95-(START+FLIGHT*.8))),pan=overflow*smooth(pt);
      pane.style.setProperty("--pan",pan.toFixed(1));
      let landed=0;
      els.forEach((el,i)=>{
        const g={x:grid[i].x,y:grid[i].y-pan},s=side[i],run=(P-START-i*STEP)/FLIGHT,t=clamp(run),e=1-(1-t)**1.45,u=1-e;
        const from={x:g.x+s*W*.2,y:H/2+size.h*.75+H*.08},via={x:g.x+s*W*.03,y:g.y+H*.3};
        const x=u*u*from.x+2*u*e*via.x+e*e*g.x,y=u*u*from.y+2*u*e*via.y+e*e*g.y,z=Math.sin(Math.PI*t)*140;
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
      pane.style.setProperty("--form",landed.toFixed(3));
      const k=1-Math.exp(-dt*6);glow.x+=(glow.tx-glow.x)*k;glow.y+=(glow.ty-glow.y)*k;
      light.style.setProperty("--gx",`${(W/2+glow.x).toFixed(1)}px`);light.style.setProperty("--gy",`${(H/2+glow.y).toFixed(1)}px`);
      const moving=Math.abs(target-P)>1e-4||Math.abs(glow.tx-glow.x)+Math.abs(glow.ty-glow.y)>.5;
      if(visible&&!document.hidden&&moving)raf=requestAnimationFrame(frame);else running=false;
    };
    const wake=()=>{if(running||!visible||document.hidden)return;running=true;then=performance.now();raf=requestAnimationFrame(frame);};
    const io=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;wake();},{rootMargin:"100px"});io.observe(sec);
    const onMove=(e:PointerEvent)=>{if(e.pointerType==="touch")return;const b=pane.getBoundingClientRect();glow.tx=e.clientX-b.left-b.width/2;glow.ty=e.clientY-b.top-b.height/2;wake();};
    const onLeave=()=>{glow.tx=0;glow.ty=box.y+box.h/2;wake();};
    const onVisibility=()=>{if(document.hidden){cancelAnimationFrame(raf);running=false;}else wake();};
    layout();const ro=new ResizeObserver(()=>{layout();wake();});ro.observe(pane);
    const heading=pane.querySelector(".deal-heading");if(heading)ro.observe(heading);
    addEventListener("scroll",wake,{passive:true});document.addEventListener("visibilitychange",onVisibility);
    pane.addEventListener("pointermove",onMove);pane.addEventListener("pointerleave",onLeave);wake();
    return()=>{cancelAnimationFrame(raf);io.disconnect();ro.disconnect();removeEventListener("scroll",wake);document.removeEventListener("visibilitychange",onVisibility);pane.removeEventListener("pointermove",onMove);pane.removeEventListener("pointerleave",onLeave);sec.style.height="";};
  },[cards.length,columns,aspect,length,curl,headroom,footroom,staticMode]);
  return <section ref={section} className={`card-deal ${className}`} data-mode={staticMode?"static":"animated"} style={{"--deal-columns":columns,"--deal-aspect":1/aspect,"--tint":tint,"--tint-ink":tintInk,"--radius":`${radius}px`,"--shade":"var(--cal-bg)","--p":0,"--form":0,"--pan":0} as CSSProperties}>
    <div ref={panel} className="deal-panel">
      <div className="deal-heading">{children}{!staticMode&&<button type="button" className="deal-skip" onClick={()=>{focusAfterSkip.current=true;setSkipped(true);}}>{t("Картуудыг шууд харах")} <span aria-hidden="true">↓</span></button>}</div>
      <div data-light className="deal-light" aria-hidden="true"/>
      <ul className="deal-cards" aria-label={t("Клубын хэсгүүд")} onFocusCapture={()=>{if(!staticMode)setSkipped(true);}}>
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
