import {useEffect,useRef,type RefObject} from 'react';

/** A visual response to narration events; browser speech does not expose a waveform. */
export function TipVoiceOrb({playing,pulse}:{playing:boolean;pulse:RefObject<{at:number;strength:number}>}){
  const ref=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const el=ref.current!,reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let frame=0,energy=0,previous=0;
    const reset=()=>{cancelAnimationFrame(frame);frame=0;previous=0;energy=0;el.style.setProperty('--orb-energy','0');};
    const draw=(now:number)=>{
      const dt=Math.min((now-(previous||now))/1000,.1);previous=now;
      const event=pulse.current;
      const target=Math.max(0,event.strength*Math.exp(-(now-event.at)/300));
      energy+=(target-energy)*(1-Math.exp(-dt*18));
      el.style.setProperty('--orb-energy',energy.toFixed(3));
      frame=requestAnimationFrame(draw);
    };
    const sync=()=>{
      reset();el.dataset.motion=String(playing&&!document.hidden&&!reduced.matches);
      if(playing&&!document.hidden&&!reduced.matches)frame=requestAnimationFrame(draw);
    };
    sync();document.addEventListener('visibilitychange',sync);reduced.addEventListener('change',sync);
    return()=>{reset();document.removeEventListener('visibilitychange',sync);reduced.removeEventListener('change',sync);};
  },[playing,pulse]);
  return <div ref={ref} className="tip-orb" data-playing={playing} aria-hidden="true">
    <div className="tip-orb-halo"/>
    <div className="tip-orb-sphere"><div className="tip-orb-flow"/><div className="tip-orb-light"/><div className="tip-orb-core"/></div>
    <div className="tip-orb-ring"/>
  </div>;
}
