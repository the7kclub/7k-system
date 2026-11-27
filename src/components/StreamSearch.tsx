import {useLanguage as useSiteLanguage, translate as uiText} from "../lib/i18n";
// Stream Search by Louis Studios — https://studios.lou15.com/?ref=21st-code
// Club adaptation: controlled URL search, token colours, accessible orb and motion controls.
import {useEffect, useRef, useState} from "react";
import {createStream2D, createStreamGL, streamLayout, type RGB, type StreamLayout} from "./stream-search-renderer";

interface StreamSearchProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
}
const PIGMENTS=["teal","lime","gold","sky","violet","indigo","pink","red","orange"];

export function StreamSearch({value,onChange,onSubmit}:StreamSearchProps) {
  useSiteLanguage();
  const rootRef=useRef<HTMLDivElement>(null),canvasRef=useRef<HTMLCanvasElement>(null),fallbackRef=useRef<HTMLCanvasElement>(null);
  const [layout,setLayout]=useState<StreamLayout|null>(null);
  const [fallback,setFallback]=useState(false),[paused,setPaused]=useState(false),[reduced,setReduced]=useState(false);
  const input=useRef<HTMLInputElement>(null);
  const live=useRef({focus:0,focusTarget:0,orb:0,orbTarget:0,keys:[] as number[],submitAt:-1,paused:false,invalidate:()=>{}});
  useEffect(()=>{live.current.paused=paused;live.current.invalidate();},[paused]);
  useEffect(()=>{
    const root=rootRef.current,canvas=canvasRef.current,backup=fallbackRef.current;if(!root||!canvas||!backup)return;
    const styles=getComputedStyle(root),probe=document.createElement("canvas").getContext("2d")!;
    probe.canvas.width=probe.canvas.height=1;
    const color=(token:string):RGB=>{probe.clearRect(0,0,1,1);probe.fillStyle=styles.getPropertyValue(token).trim();probe.fillRect(0,0,1,1);const d=probe.getImageData(0,0,1,1).data;return [d[0]/255,d[1]/255,d[2]/255];};
    const palette=PIGMENTS.map(k=>color(`--stream-${k}`)),bg=color("--cal-bg"),beam=color("--stream-beam");
    let glRenderer=createStreamGL(canvas),renderer=glRenderer??createStream2D(backup),isGL=!!glRenderer;
    setFallback(!isGL);
    let L=streamLayout(root.clientWidth,root.clientHeight,parseFloat(styles.getPropertyValue("--stream-field-min")));
    setLayout(L);
    const st=live.current,mq=matchMedia("(prefers-reduced-motion: reduce)");let reduce=mq.matches,visible=false,hidden=document.hidden,disposed=false;
    setReduced(reduce);
    let raf=0,clock=0,last=performance.now(),lastDraw=0,dirty=true;
    const running=()=>isGL&&!reduce&&!st.paused&&visible&&!hidden&&!disposed;
    const draw=(now:number)=>{
      if(!renderer||disposed)return;
      const keys=[-1,-1,-1,-1,-1,-1];
      if(!reduce&&!st.paused)st.keys.slice(-6).reverse().forEach((t,i)=>{const age=(now-t)/1000;if(age<2.2)keys[i]=age;});
      const age=st.submitAt>=0?(now-st.submitAt)/1000:-1;
      renderer.draw({layout:L,dpr:Math.min(1.25,window.devicePixelRatio||1),t:clock,motion:!reduce&&!st.paused,focus:st.focus,orb:st.orb,keys,submit:!reduce&&!st.paused&&age>=0&&age<3?age:-1,bg,beam,palette},dirty);
      dirty=false;
    };
    const tick=(now:number)=>{
      raf=0;if(!running())return;
      if(now-lastDraw>=1000/30){const dt=Math.min(.1,(now-last)/1000);last=lastDraw=now;clock=(clock+dt)%10;const k=1-Math.exp(-dt/.14);st.focus+=(st.focusTarget-st.focus)*k;st.orb+=(st.orbTarget-st.orb)*k;st.keys=st.keys.filter(t=>now-t<2200);draw(now);}
      raf=requestAnimationFrame(tick);
    };
    const start=()=>{if(!raf&&running()){last=performance.now();raf=requestAnimationFrame(tick);}};
    st.invalidate=()=>{
      if(running())start();else {cancelAnimationFrame(raf);raf=0;st.focus=st.focusTarget;st.orb=st.orbTarget;draw(performance.now());}
    };
    const resize=()=>{
      const computed=getComputedStyle(root);L=streamLayout(root.clientWidth,root.clientHeight,parseFloat(computed.getPropertyValue("--stream-field-min")));setLayout(L);dirty=true;st.invalidate();
    };
    const ro=new ResizeObserver(resize);ro.observe(root);
    const io=new IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);if(visible)start();else {cancelAnimationFrame(raf);raf=0;}},{threshold:.05});io.observe(root);
    const visibility=()=>{hidden=document.hidden;if(hidden){cancelAnimationFrame(raf);raf=0;}else start();};document.addEventListener("visibilitychange",visibility);
    const motion=()=>{reduce=mq.matches;setReduced(reduce);st.invalidate();};mq.addEventListener("change",motion);
    const lost=(event:Event)=>{event.preventDefault();cancelAnimationFrame(raf);raf=0;renderer?.dispose();renderer=createStream2D(backup);isGL=false;setFallback(true);dirty=true;draw(performance.now());};
    const restored=()=>{renderer?.dispose();glRenderer=createStreamGL(canvas);renderer=glRenderer??createStream2D(backup);isGL=!!glRenderer;setFallback(!isGL);dirty=true;st.invalidate();};
    canvas.addEventListener("webglcontextlost",lost);canvas.addEventListener("webglcontextrestored",restored);
    draw(performance.now());
    return()=>{disposed=true;cancelAnimationFrame(raf);ro.disconnect();io.disconnect();document.removeEventListener("visibilitychange",visibility);mq.removeEventListener("change",motion);canvas.removeEventListener("webglcontextlost",lost);canvas.removeEventListener("webglcontextrestored",restored);renderer?.dispose();st.invalidate=()=>{};};
  },[]);
  const pulse=()=>{live.current.keys.push(performance.now());if(live.current.keys.length>12)live.current.keys.shift();live.current.invalidate();};
  return (
    <div className={`stream-search${fallback?" stream-search--fallback":""}`} ref={rootRef} data-renderer={fallback?"2d":"webgl"}>
      <canvas ref={canvasRef} className="stream-canvas" aria-hidden="true" />
      <canvas ref={fallbackRef} className="stream-backup" aria-hidden="true" />
      {layout&&<form className={`stream-form${value?" stream-form--filled":""}`} role="search" aria-label={uiText("Календарийн хайлт")}
        style={{left:layout.pl,top:layout.cy-layout.radius,width:layout.pr-layout.pl,height:layout.radius*2}}
        onSubmit={event=>{event.preventDefault();live.current.submitAt=performance.now();live.current.invalidate();onSubmit();}}>
        <input ref={input} type="search" name="q" aria-label={uiText("Уралдаан, байршил хайх")} value={value} maxLength={120}
          placeholder={uiText("Уралдаан, газар хайх")} autoComplete="off" spellCheck={false} enterKeyHint="search"
          onChange={event=>{onChange(event.target.value);pulse();}}
          onFocus={()=>{live.current.focusTarget=1;live.current.invalidate();}} onBlur={()=>{live.current.focusTarget=0;live.current.invalidate();}} />
        {value&&<button type="button" className="stream-clear" aria-label={uiText("Хайлтыг цэвэрлэх")} onClick={()=>{onChange("");pulse();input.current?.focus();}}>×</button>}
        <button type="submit" className="stream-orb" aria-label={uiText("Хайх")}
          onPointerEnter={()=>{live.current.orbTarget=1;live.current.invalidate();}} onPointerLeave={()=>{live.current.orbTarget=0;live.current.invalidate();}}
          onFocus={()=>{live.current.orbTarget=1;live.current.invalidate();}} onBlur={()=>{live.current.orbTarget=0;live.current.invalidate();}}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6" /><path d="m15 15 5 5" /></svg>
        </button>
      </form>}
      {!reduced&&!fallback&&<button type="button" className="stream-motion" aria-pressed={!paused} onClick={()=>setPaused(p=>!p)}>{paused?uiText("Хөдөлгөөн асаах"):uiText("Хөдөлгөөн зогсоох")}</button>}
    </div>
  );
}
