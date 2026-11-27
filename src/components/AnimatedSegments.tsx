import {useLayoutEffect, useRef, type ReactNode, type HTMLAttributes} from 'react';

/** Keep real links/buttons and their URL state; animate only the selection surface. */
export function AnimatedSegments({children,className='',label,...props}:{children:ReactNode;label:string}&HTMLAttributes<HTMLElement>) {
  const root=useRef<HTMLElement>(null);
  useLayoutEffect(()=>{
    const el=root.current!;
    let frame=0,readyFrame=0;
    const measure=()=>{
      const selected=el.querySelector<HTMLElement>('[aria-current]:not([aria-current="false"]),[aria-pressed="true"]');
      if(!selected){el.dataset.segmentReady='false';return;}
      const outer=el.getBoundingClientRect(),inner=selected.getBoundingClientRect();
      if(el.scrollWidth>el.clientWidth&&(inner.left<outer.left||inner.right>outer.right)){
        el.scrollTo({left:Math.max(0,selected.offsetLeft-el.clientWidth/2+selected.offsetWidth/2),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
      }
      const styles=getComputedStyle(selected);
      el.style.setProperty('--segment-x',`${inner.left-outer.left-el.clientLeft+el.scrollLeft}px`);
      el.style.setProperty('--segment-y',`${inner.top-outer.top-el.clientTop+el.scrollTop}px`);
      el.style.setProperty('--segment-w',`${inner.width}px`);
      el.style.setProperty('--segment-h',`${inner.height}px`);
      el.style.setProperty('--segment-tone',styles.getPropertyValue('--control-tone').trim()||styles.getPropertyValue('--brand-violet').trim());
      el.dataset.segmentReady='true';
      if(!el.dataset.segmentAnimated)readyFrame=requestAnimationFrame(()=>{el.dataset.segmentAnimated='true';});
    };
    const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(measure);};
    const resize=new ResizeObserver(schedule);resize.observe(el);
    for(const child of el.children)if(!child.classList.contains('segment-indicator'))resize.observe(child);
    const mutation=new MutationObserver(schedule);
    mutation.observe(el,{subtree:true,attributes:true,attributeFilter:['aria-current','aria-pressed']});
    measure();
    return()=>{cancelAnimationFrame(frame);cancelAnimationFrame(readyFrame);resize.disconnect();mutation.disconnect();};
  });
  return <nav {...props} ref={root} className={`animated-segments ${className}`} aria-label={label}>
    <span className="segment-indicator" aria-hidden="true"/>{children}
  </nav>;
}
