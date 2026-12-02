import {useEffect,useRef,useState,type ChangeEvent,type PointerEvent,type KeyboardEvent,type CSSProperties} from 'react';
import {useLanguage} from '../../lib/i18n';
import {BRAND_ASSETS} from '../../lib/brand';
import {Select,toastError} from '../ui';
import {AnimatedSegments} from '../AnimatedSegments';
import {ASPECTS,W,COLORS,initialComposition,playerBox,jack,clamp,type Composition,type Aspect,type Panel,type Point,type ColorId,type Palette,type Bud} from './model';
import {Cable} from './cable';
import {renderComposition,type RenderAssets} from './draw';
import {profilePlaylist,type PlaylistTrack} from './playlist';

type Asset={image:HTMLImageElement;url:string};
type Drag={kind:'photo'|'player'|'left'|'right'|'stats'|'resize';pointer:number;start:Point;initial:Composition;oldPin:Point|null};
const panels:{id:Panel;label:string;icon:string}[]=[{id:'photo',label:'Зураг',icon:'▧'},{id:'background',label:'Дэвсгэр',icon:'▦'},{id:'player',label:'Тоглуулагч',icon:'♫'},{id:'earbuds',label:'Чихэвч',icon:'♧'},{id:'aspect',label:'Харьцаа',icon:'▯'},{id:'strava',label:'Strava PNG',icon:'↗'}];
function palette():Palette{
 const style=getComputedStyle(document.documentElement);
 const value=(key:string)=>style.getPropertyValue(key).trim();
 return {colors:Object.fromEntries(COLORS.map(c=>[c.id,value(c.token)])) as Palette['colors'],white:value('--ps-white'),black:value('--ps-black'),paper:value('--ps-paper'),muted:value('--ps-muted')};
}
export function PostStudio({aspect,panel,onAspect,onPanel,tracks=profilePlaylist}:{aspect:Aspect;panel:Panel;onAspect:(v:Aspect)=>void;onPanel:(v:Panel)=>void;tracks?:readonly PlaylistTrack[]}){
 const {t,lang}=useLanguage();
 const [state,setState]=useState(initialComposition),[photo,setPhoto]=useState<Asset|null>(null),[stats,setStats]=useState<Asset|null>(null),[busy,setBusy]=useState(false),[side,setSide]=useState<'both'|'left'|'right'>('both');
 const stateRef=useRef(state),photoRef=useRef(photo),statsRef=useRef(stats);stateRef.current=state;photoRef.current=photo;statsRef.current=stats;
 const frame=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null),left=useRef<HTMLButtonElement>(null),right=useRef<HTMLButtonElement>(null),solver=useRef<Cable|null>(null),logo=useRef<HTMLImageElement|null>(null);
 const inputPhoto=useRef<HTMLInputElement>(null),inputStats=useRef<HTMLInputElement>(null),drag=useRef<Drag|null>(null),targets=useRef<[Point|null,Point|null]>([null,null]),refresh=useRef<()=>void>(()=>{});
 const uploads=useRef({photo:0,stats:0}),alive=useRef(true);
 const h=ASPECTS[aspect];
 const update=(fn:(old:Composition)=>Composition)=>setState(old=>{const next=fn(old);stateRef.current=next;return next;});
 const setBud=(patch:Partial<Bud>)=>update(old=>({...old,buds:old.buds.map((bud,i)=>side==='both'||(side==='left'?i===0:i===1)?{...bud,...patch}:bud) as Composition['buds']}));
 useEffect(()=>{
  const image=new Image();image.onload=()=>{logo.current=image;refresh.current();};image.src=BRAND_ASSETS.club;
  return()=>{image.onload=null;};
 },[]);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;photoRef.current&&URL.revokeObjectURL(photoRef.current.url);statsRef.current&&URL.revokeObjectURL(statsRef.current.url);};},[]);
 useEffect(()=>{
  const c=canvas.current!,context=c.getContext('2d')!,reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const cable=new Cable(h,jack(stateRef.current,h));solver.current=cable;
  let raf=0,last=0,accumulator=0,quiet=0,steps=0;
  const pins=()=>stateRef.current.buds.map(b=>b.pin?{x:b.pin.x*W,y:b.pin.y*h}:null) as [Point|null,Point|null];
  const render=()=>{
   const rect=c.getBoundingClientRect(),ratio=Math.min(devicePixelRatio||1,2),width=Math.round(rect.width*ratio),height=Math.round(rect.height*ratio);
   if(!width||!height)return;
   if(c.width!==width||c.height!==height){c.width=width;c.height=height;}
   context.setTransform(width/W,0,0,height/h,0,0);
   const assets:RenderAssets={photo:photoRef.current?.image??null,stats:statsRef.current?.image??null,logo:logo.current};
   renderComposition(context,stateRef.current,aspect,assets,cable.snapshot(),palette(),t('Зураг нэмэх'),t('Дууны нэр'),t('Уран бүтээлч'),t('Сонсож буй'));
   [left.current,right.current].forEach((element,i)=>{if(!element)return;const p=cable.point(i);element.style.left=`${p.x/W*100}%`;element.style.top=`${p.y/h*100}%`;});
  };
  const step=()=>cable.step(jack(stateRef.current,h),pins(),targets.current);
  const tick=(now:number)=>{
   raf=0;if(document.hidden)return;
   accumulator+=Math.min((now-(last||now))/1000,.05);last=now;
   while(accumulator>=1/60){step();accumulator-=1/60;steps++;}
   render();
   const energy=Math.max(...cable.nodes.filter(n=>!n.fixed).map(n=>Math.hypot(n.x-n.oldX,n.y-n.oldY)));
   quiet=energy<.12?quiet+1:0;
   if((quiet<45&&steps<1800)||drag.current)raf=requestAnimationFrame(tick);
  };
  const restart=()=>{
   if(document.hidden)return;
   if(reduced.matches){for(let i=0;i<90;i++)step();render();return;}
   quiet=0;steps=0;if(!raf){last=0;accumulator=1/60;raf=requestAnimationFrame(tick);}
  };
  refresh.current=restart;
  const resize=new ResizeObserver(()=>{render();restart();});resize.observe(c);
  const visibility=()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0;}else restart();};
  document.addEventListener('visibilitychange',visibility);reduced.addEventListener('change',restart);
  for(let i=0;i<40;i++)step();render();restart();
  return()=>{cancelAnimationFrame(raf);resize.disconnect();document.removeEventListener('visibilitychange',visibility);reduced.removeEventListener('change',restart);refresh.current=()=>{};};
 },[aspect,lang]);
 useEffect(()=>{refresh.current();},[state,photo,stats]);
 useEffect(()=>{
  update(s=>{
   const box=playerBox(s,h),image=statsRef.current?.image;
   const width=image?Math.min(s.stats.width,.9*h/(W*image.naturalHeight/image.naturalWidth)):s.stats.width;
   const sh=image?width*W*image.naturalHeight/image.naturalWidth:0;
   return {...s,player:{...s.player,x:clamp(s.player.x,0,1-box.w/W),y:clamp(s.player.y,0,1-box.h/h)},stats:{...s.stats,width,x:clamp(s.stats.x,0,1-width),y:clamp(s.stats.y,0,Math.max(0,1-sh/h))}};
  });
 },[aspect]);
 const load=async(file:File|undefined,kind:'photo'|'stats')=>{
  if(!file)return;const generation=++uploads.current[kind];let url='';
  try{
   if(kind==='stats'?file.type!=='image/png':!['image/png','image/jpeg','image/webp'].includes(file.type))throw new Error(t(kind==='stats'?'Тунгалаг дэвсгэртэй PNG сонгоно уу.':'JPG, PNG эсвэл WebP зураг сонгоно уу.'));
   if(file.size>20*1024*1024)throw new Error(t('20 МБ-аас бага зураг сонгоно уу.'));
   url=URL.createObjectURL(file);const image=new Image();image.src=url;await image.decode();
   if(!image.naturalWidth||image.naturalWidth>16000||image.naturalHeight>16000)throw new Error(t('Зургийн хэмжээ хэт том байна.'));
   if(!alive.current||uploads.current[kind]!==generation){URL.revokeObjectURL(url);return;}
   const old=kind==='photo'?photoRef.current:statsRef.current;if(old)URL.revokeObjectURL(old.url);
   if(kind==='photo'){photoRef.current={image,url};setPhoto({image,url});update(s=>({...s,photo:{x:.5,y:.3,zoom:1}}));}
   else {statsRef.current={image,url};setStats({image,url});update(s=>({...s,stats:{x:.1,y:.1,width:Math.min(.38,.75*h/(W*image.naturalHeight/image.naturalWidth))}}));}
  }catch(error){if(url)URL.revokeObjectURL(url);toastError(error);}
 };
 const fileChange=(event:ChangeEvent<HTMLInputElement>,kind:'photo'|'stats')=>{void load(event.target.files?.[0],kind);event.target.value='';};
 const local=(e:{clientX:number;clientY:number})=>{const r=frame.current!.getBoundingClientRect();return {x:(e.clientX-r.left)/r.width*W,y:(e.clientY-r.top)/r.height*h};};
 const start=(event:PointerEvent<HTMLElement>,kind:Drag['kind'])=>{
  if(event.button!==0||drag.current)return;if(kind==='photo'&&!photo)return;
  event.preventDefault();event.currentTarget.setPointerCapture(event.pointerId);
  const sideIndex=kind==='left'?0:1;
  drag.current={kind,pointer:event.pointerId,start:local(event),initial:structuredClone(stateRef.current),oldPin:stateRef.current.buds[sideIndex].pin};
  if(kind==='left'||kind==='right')targets.current[sideIndex]={...solver.current!.point(sideIndex)};
  refresh.current();
 };
 const move=(event:PointerEvent<HTMLElement>)=>{
  const d=drag.current;if(!d||d.pointer!==event.pointerId)return;event.preventDefault();const p=local(event),dx=p.x-d.start.x,dy=p.y-d.start.y;
  if(d.kind==='left'||d.kind==='right'){targets.current[d.kind==='left'?0:1]={x:clamp(p.x,28,W-28),y:clamp(p.y,28,h-28)};refresh.current();return;}
  if(d.kind==='player'){
   const b=playerBox(d.initial,h);update(s=>({...s,player:{...s.player,x:clamp(b.x+dx,0,W-b.w)/W,y:clamp(b.y+dy,0,h-b.h)/h}}));
  }else if(d.kind==='stats'){
   const w=d.initial.stats.width*W,sh=w*statsRef.current!.image.naturalHeight/statsRef.current!.image.naturalWidth;
   update(s=>({...s,stats:{...s.stats,x:clamp(d.initial.stats.x*W+dx,0,W-w)/W,y:clamp(d.initial.stats.y*h+dy,0,Math.max(0,h-sh))/h}}));
  }else if(d.kind==='resize'){
   const image=statsRef.current!.image,ratio=image.naturalHeight/image.naturalWidth;
   const max=Math.min((1-d.initial.stats.x),((1-d.initial.stats.y)*h)/(W*ratio));
   update(s=>({...s,stats:{...s.stats,width:clamp(d.initial.stats.width+dx/W,.08,Math.max(.08,max))}}));
  }else{
   const image=photoRef.current!.image,scale=Math.max(W/image.naturalWidth,h/2/image.naturalHeight)*d.initial.photo.zoom;
   const ox=image.naturalWidth*scale-W,oy=image.naturalHeight*scale-h/2;
   update(s=>({...s,photo:{...s.photo,x:ox>1?clamp(d.initial.photo.x-dx/ox,0,1):.5,y:oy>1?clamp(d.initial.photo.y-dy/oy,0,1):.5}}));
  }
 };
 const end=(event:PointerEvent<HTMLElement>)=>{
  const d=drag.current;if(!d||d.pointer!==event.pointerId)return;
  if(d.kind==='left'||d.kind==='right'){
   const side=d.kind==='left'?0:1,p=targets.current[side]??local(event),cancel=event.type==='pointercancel';
   const pin=cancel?d.oldPin:(photoRef.current&&p.y<=h/2?{x:p.x/W,y:p.y/h}:null);
   update(s=>({...s,buds:s.buds.map((b,i)=>i===side?{...b,pin}:b) as Composition['buds']}));targets.current[side]=null;
  }
  drag.current=null;refresh.current();
 };
 const keyMove=(event:KeyboardEvent<HTMLElement>,kind:'left'|'right'|'player'|'stats')=>{
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;event.preventDefault();const amount=event.shiftKey?18:5;
  const dx=event.key==='ArrowLeft'?-amount:event.key==='ArrowRight'?amount:0,dy=event.key==='ArrowUp'?-amount:event.key==='ArrowDown'?amount:0;
  if(kind==='left'||kind==='right'){const side=kind==='left'?0:1,p=solver.current!.point(side);update(s=>({...s,buds:s.buds.map((b,i)=>i===side?{...b,pin:{x:clamp(p.x+dx,28,W-28)/W,y:clamp(p.y+dy,28,h-28)/h}}:b) as Composition['buds']}));}
  else if(kind==='player'){const b=playerBox(stateRef.current,h);update(s=>({...s,player:{...s.player,x:clamp(b.x+dx,0,W-b.w)/W,y:clamp(b.y+dy,0,h-b.h)/h}}));}
  else update(s=>({...s,stats:{...s.stats,x:clamp(s.stats.x+dx/W,0,1-s.stats.width),y:clamp(s.stats.y+dy/h,0,.9)}}));
 };
 const exportImage=async()=>{
  if(busy||!photo)return;setBusy(true);
  try{
   await document.fonts.ready;const output=document.createElement('canvas');output.width=2160;output.height=2160*h/W;
   const c=output.getContext('2d')!;c.scale(2160/W,2160/W);
   renderComposition(c,stateRef.current,aspect,{photo:photo.image,stats:stats?.image??null,logo:logo.current},solver.current!.snapshot(),palette(),'','','',t('Сонсож буй'));
   const blob=await new Promise<Blob>((resolve,reject)=>output.toBlob(b=>b?resolve(b):reject(new Error(t('PNG үүсгэж чадсангүй.'))),'image/png'));
   const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=`7k-club-${aspect}.png`;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch(error){toastError(error);}finally{setBusy(false);}
 };
 const b=playerBox(state,h),overlay=stats?{x:state.stats.x*W,y:state.stats.y*h,w:state.stats.width*W,h:state.stats.width*W*stats.image.naturalHeight/stats.image.naturalWidth}:null;
 const position=(box:{x:number;y:number;w:number;h:number}):CSSProperties=>({left:`${box.x/W*100}%`,top:`${box.y/h*100}%`,width:`${box.w/W*100}%`,height:`${box.h/h*100}%`});
 const events={onPointerMove:move,onPointerUp:end,onPointerCancel:end,onLostPointerCapture:end};
 return <div className="ps-editor">
  <input ref={inputPhoto} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e=>fileChange(e,'photo')}/>
  <input ref={inputStats} type="file" accept="image/png" hidden onChange={e=>fileChange(e,'stats')}/>
  <div className="ps-preview-area">
   <div ref={frame} className="ps-composition" style={{'--ps-ratio':aspect==='post'?'3 / 4':'9 / 16'} as CSSProperties} data-aspect={aspect} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void load(e.dataTransfer.files[0],'photo');}}>
    <canvas ref={canvas} className="ps-canvas" aria-label={t('Зохиомжийн урьдчилсан харагдац')}/>
    <button className="ps-photo-target" type="button" onClick={()=>{if(!photo)inputPhoto.current?.click();}} aria-label={t(photo?'Зургийг чирж хүрээлэх':'Зураг нэмэх')} onPointerDown={e=>start(e,'photo')} {...events} onKeyDown={e=>{if(photo&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();update(s=>({...s,photo:{...s.photo,x:clamp(s.photo.x+(e.key==='ArrowLeft'?-.03:e.key==='ArrowRight'?.03:0),0,1),y:clamp(s.photo.y+(e.key==='ArrowUp'?-.03:e.key==='ArrowDown'?.03:0),0,1)}}));}}}/>
    <button type="button" className="ps-object-target ps-player-target" style={position(b)} aria-label={t('Тоглуулагчийг зөөх')} onPointerDown={e=>start(e,'player')} {...events} onKeyDown={e=>keyMove(e,'player')}/>
    {([left,right] as const).map((ref,i)=><button key={i} type="button" ref={ref} className="ps-bud-target" data-side={i===0?'left':'right'} data-pinned={!!state.buds[i].pin} aria-label={t(i===0?'Зүүн чихэвчийг зөөх':'Баруун чихэвчийг зөөх')} onPointerDown={e=>start(e,i===0?'left':'right')} {...events} onKeyDown={e=>keyMove(e,i===0?'left':'right')}/>)}
    {overlay&&<><button type="button" className="ps-object-target ps-stats-target" style={position(overlay)} aria-label={t('Strava зургийг зөөх')} onPointerDown={e=>start(e,'stats')} {...events} onKeyDown={e=>keyMove(e,'stats')}/><button className="ps-resize-target" type="button" style={{left:`${(overlay.x+overlay.w)/W*100}%`,top:`${(overlay.y+overlay.h)/h*100}%`}} aria-label={t('Strava зургийн хэмжээг өөрчлөх')} onPointerDown={e=>start(e,'resize')} {...events} onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();update(s=>({...s,stats:{...s.stats,width:clamp(s.stats.width+(e.key==='ArrowRight'?.02:-.02),.08,1-s.stats.x)}}));}}}><span aria-hidden="true">↘</span></button></>}
   </div>
  </div>
  <section className="ps-tray" aria-label={t('Зохиомж засах')}>
   <div className="ps-tray-head"><nav className="ps-tabs" aria-label={t('Засах хэсэг')}>{panels.map(item=><button key={item.id} type="button" aria-pressed={panel===item.id} onClick={()=>onPanel(item.id)}><ToolIcon panel={item.id}/>{t(item.label)}</button>)}</nav><button type="button" className="btn ps-export" disabled={busy||!photo} onClick={()=>void exportImage()}>{busy?t('Бэлдэж байна…'):t('PNG татах')} <span aria-hidden="true">↓</span></button></div>
   <div className="ps-panel" key={panel}>
    {panel==='photo'&&<><button className="btn btn-quiet" onClick={()=>inputPhoto.current?.click()}>{t(photo?'Зураг солих':'Зураг нэмэх')}</button><label className="ps-range"><span>{t('Зураг томруулах')}</span><input type="range" min="1" max="3" step=".02" value={state.photo.zoom} onChange={e=>update(s=>({...s,photo:{...s.photo,zoom:Number(e.target.value)}}))} disabled={!photo}/></label><p className="ps-help">{t('Зургаа чирж хүрээлнэ. Чихэвчийг зураг дээр тавихад тэр цэгт тогтоно.')}</p></>}
    {panel==='background'&&<><Swatches label={t('Суурь өнгө')} value={state.background} onChange={background=>update(s=>({...s,background}))}/><Choices label={t('Хээ')} value={state.pattern} options={[['dots','Цэгэн'],['stars','Одтой'],['grid','Тор'],['none','Хээгүй']]} onChange={pattern=>update(s=>({...s,pattern}))}/><Choices label={t('Дэвсгэрийн хэв')} value={state.backgroundStyle} options={[['paper','Цаас'],['flat','Жигд'],['gradient','Уусалт']]} onChange={backgroundStyle=>update(s=>({...s,backgroundStyle}))}/></>}
    {panel==='player'&&<><Choices label={t('Тоглуулагчийн загвар')} value={state.player.design} options={[['square','Квадрат'],['wide','Өргөн'],['disc','Пянз']]} onChange={design=>update(s=>{const next={...s,player:{...s.player,design}},box=playerBox(next,h);return {...next,player:{...next.player,x:clamp(box.x,0,W-box.w)/W,y:clamp(box.y,0,h-box.h)/h}};})}/><Swatches label={t('Тоглуулагчийн өнгө')} value={state.player.color} onChange={color=>update(s=>({...s,player:{...s.player,color}}))}/><div className="ps-song-fields"><label className="field"><span>{t('Дууны нэр')}</span><input className="input" value={state.player.title} maxLength={120} placeholder={t('Дууны нэр')} onChange={e=>update(s=>({...s,player:{...s.player,title:e.target.value}}))}/></label><label className="field"><span>{t('Уран бүтээлч')}</span><input className="input" value={state.player.artist} maxLength={120} placeholder={t('Уран бүтээлч')} onChange={e=>update(s=>({...s,player:{...s.player,artist:e.target.value}}))}/></label></div><div className="field"><span>{t('Плейлистээс сонгох')}</span>{tracks.length?<Select label={t('Плейлистээс сонгох')} value={tracks.find(track=>track.title===state.player.title&&track.artist===state.player.artist)?.id??null} options={tracks.map(track=>({value:track.id,label:`${track.title} · ${track.artist}`}))} onChange={id=>{const song=tracks.find(track=>track.id===id)!;update(s=>({...s,player:{...s.player,title:song.title,artist:song.artist}}));}}/>:<p className="ps-help">{t('Дууны жагсаалт одоогоор холбогдоогүй. Нэр, уран бүтээлчийг гараар оруулж болно.')}</p>}</div></>}
    {panel==='earbuds'&&<><Choices label={t('Засах чихэвч')} value={side} options={[['both','Хоёул'],['left','Зүүн'],['right','Баруун']]} onChange={setSide}/><Choices label={t('Чихэвчийн хэлбэр')} value={state.buds[side==='right'?1:0].shape} options={[['heart','Зүрх'],['circle','Дугуй'],['star','Од']]} onChange={shape=>setBud({shape})}/><Choices label={t('Чихэвчийн загвар')} value={state.buds[side==='right'?1:0].design} options={[['crayon','Тосон харандаа'],['solid','Бүтэн'],['outline','Хүрээ']]} onChange={design=>setBud({design})}/><Swatches label={t('Чихэвчийн өнгө')} value={state.buds[side==='right'?1:0].color} onChange={color=>setBud({color})}/><Swatches label={t('Утасны өнгө')} value={state.wire} onChange={wire=>update(s=>({...s,wire}))}/><button type="button" className="btn btn-quiet" onClick={()=>update(s=>({...s,buds:s.buds.map(b=>({...b,pin:null})) as Composition['buds']}))}>{t('Чихэвчийг суллах')}</button></>}
    {panel==='aspect'&&<Choices label={t('Харьцаа')} value={aspect} options={[['post','Пост · 3:4'],['story','Стори · 9:16']]} onChange={onAspect}/>}
    {panel==='strava'&&<><button type="button" className="btn btn-quiet" onClick={()=>inputStats.current?.click()}>{t(stats?'Strava PNG солих':'Strava PNG нэмэх')}</button><p className="ps-help">{t('Strava-аас авсан тунгалаг PNG зургаа нэмээд чирж байрлуулна. Булангаас нь хэмжээг өөрчилнө.')}</p>{stats&&<><label className="ps-range"><span>{t('Зургийн өргөн')}</span><input type="range" min=".08" max={Math.max(.08,1-state.stats.x)} step=".01" value={state.stats.width} onChange={e=>update(s=>({...s,stats:{...s.stats,width:Number(e.target.value)}}))}/></label><button type="button" className="btn btn-quiet" onClick={()=>{uploads.current.stats++;URL.revokeObjectURL(stats.url);statsRef.current=null;setStats(null);}}>{t('Strava PNG авах')}</button></>}</>}
   </div>
  </section>
  <p className="ps-instructions">{t('Зургаа чирж хүрээлнэ. Тоглуулагч болон чихэвчийг чирж зөөнө. Зураг дээр тавьсан чихэвч тогтоно.')}</p>
 </div>;
}
function Choices<T extends string>({label,value,options,onChange}:{label:string;value:T;options:readonly(readonly[T,string])[];onChange:(v:T)=>void}){const {t}=useLanguage();return <div className="ps-choice"><span>{label}</span><AnimatedSegments className="ps-segments" label={label}>{options.map(([id,text])=><button type="button" key={id} aria-pressed={value===id} onClick={()=>onChange(id)}>{t(text)}</button>)}</AnimatedSegments></div>;}
function Swatches({label,value,onChange}:{label:string;value:ColorId;onChange:(v:ColorId)=>void}){const {t}=useLanguage();return <div className="ps-choice"><span>{label}</span><div className="ps-swatches" role="group" aria-label={label}>{COLORS.map(c=><button type="button" key={c.id} aria-label={t(c.label)} aria-pressed={value===c.id} onClick={()=>onChange(c.id)} style={{'--ps-swatch':`var(${c.token})`} as CSSProperties}><span aria-hidden="true"/></button>)}</div></div>;}

function ToolIcon({panel}:{panel:Panel}){
 const paths:Record<Panel,string>={photo:'M4 4h16v16H4z M4 15l5-5 5 6 3-3 3 4 M15 8h.01',background:'M4 4h16v16H4z M4 10h16 M4 16h16 M10 4v16 M16 4v16',player:'M9 18V6l10-2v12 M5 18a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M15 16a3 3 0 1 0 6 0a3 3 0 1 0-6 0',earbuds:'M4 13v-2a8 8 0 0 1 16 0v2 M4 11H2v8h5v-8H4 M20 11h2v8h-5v-8h3',aspect:'M6 2h12v20H6z M9 5h6 M10 19h4',strava:'M4 20h16 M7 15l4-10 4 10 M14 12l3 7 3-7'};
 return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[panel]}/></svg>;
}
