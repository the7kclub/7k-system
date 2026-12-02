import {useEffect,useId,useImperativeHandle,useRef,useState,type Ref} from "react";
import {useLanguage,translate as t} from "../lib/i18n";
import {circularMedalFile,cropArea,type MedalCrop} from "../lib/medal-crop";
import type {ImageValue} from "./MemberBasics";
import {ProfileAction} from "./ProfileAction";
import {toastError} from "./ui";

export interface MedalPhotoHandle {getFile:()=>Promise<File|null>;clearPending:()=>void}
export function MedalPhotoPicker({ref,value,onChange,onStatus,available,disabled}:{ref:Ref<MedalPhotoHandle>;value:ImageValue;onChange:(v:ImageValue)=>void;onStatus:(status:{loading:boolean;hasFile:boolean})=>void;available:boolean|undefined;disabled:boolean}){
  useLanguage();const input=useRef<HTMLInputElement>(null),request=useRef(0),help=useId();
  const [source,setSource]=useState<{image:HTMLImageElement;url:string}|null>(null),[loading,setLoading]=useState(false),[crop,setCrop]=useState<MedalCrop>({x:0,y:0,zoom:1});
  const drag=useRef<{id:number;x:number;y:number;cx:number;cy:number;ratio:number}|null>(null);
  useEffect(()=>()=>{request.current++;},[]);
  useEffect(()=>()=>{if(source)URL.revokeObjectURL(source.url);},[source]);
  useEffect(()=>onStatus({loading,hasFile:!!source}),[loading,source,onStatus]);
  useImperativeHandle(ref,()=>({getFile:async()=>source?circularMedalFile(source.image,crop):null,clearPending:()=>setSource(null)}),[source,crop]);
  const choose=async(file:File)=>{
    const seq=++request.current;setLoading(true);let url="";
    try{
      if(file.size>8*1024*1024)throw new Error(t("Зураг 8 МБ-аас бага байх ёстой."));
      if(!["image/jpeg","image/png","image/webp"].includes(file.type))throw new Error(t("JPG, PNG эсвэл WebP зураг сонгоно уу."));
      url=URL.createObjectURL(file);const image=new Image();image.src=url;await image.decode();
      if(image.naturalWidth*image.naturalHeight>40_000_000||Math.max(image.naturalWidth,image.naturalHeight)>16384)throw new Error(t("Зургийн хэмжээ хэт том байна."));
      if(seq!==request.current){URL.revokeObjectURL(url);return;}
      setCrop({x:image.naturalWidth/2,y:image.naturalHeight/2,zoom:1});setSource({image,url});
    }catch(error){if(url)URL.revokeObjectURL(url);if(seq===request.current)toastError(error);}
    finally{if(seq===request.current)setLoading(false);}
  };
  const area=source?cropArea(source.image.naturalWidth,source.image.naturalHeight,crop):null;
  const move=(x:number,y:number)=>{if(!source)return;const a=cropArea(source.image.naturalWidth,source.image.naturalHeight,{...crop,x,y});setCrop({...crop,x:a.x,y:a.y});};
  return <div className="medal-photo-picker">
    <p className="label">{t("Медалийн зураг")}</p>
    <input ref={input} hidden type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)void choose(file);}}/>
    {source&&area?<>
      <div className="medal-crop-stage" role="group" tabIndex={disabled?-1:0} aria-label={t("Зургийн хүрээг тааруулах")} aria-describedby={help}
        onPointerDown={e=>{if(disabled||!e.isPrimary||e.button!==0)return;e.preventDefault();e.currentTarget.focus();e.currentTarget.setPointerCapture(e.pointerId);drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,cx:area.x,cy:area.y,ratio:area.side/e.currentTarget.clientWidth};}}
        onPointerMove={e=>{const d=drag.current;if(!d||d.id!==e.pointerId||disabled)return;move(d.cx-(e.clientX-d.x)*d.ratio,d.cy-(e.clientY-d.y)*d.ratio);}}
        onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}} onLostPointerCapture={()=>{drag.current=null;}}
        onKeyDown={e=>{if(disabled||!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key))return;e.preventDefault();const step=area.side*(e.shiftKey?.01:.04);move(area.x+(e.key==="ArrowLeft"?step:e.key==="ArrowRight"?-step:0),area.y+(e.key==="ArrowUp"?step:e.key==="ArrowDown"?-step:0));}}>
        <img src={source.url} alt="" draggable={false} style={{width:`${source.image.naturalWidth/area.side*100}%`,height:`${source.image.naturalHeight/area.side*100}%`,left:`${(0.5-area.x/area.side)*100}%`,top:`${(0.5-area.y/area.side)*100}%`}}/>
      </div>
      <label className="medal-crop-zoom"><span>{t("Зураг томруулах")}</span><input type="range" min="1" max="4" step="0.01" value={crop.zoom} disabled={disabled} onChange={e=>{const zoom=Number(e.target.value),a=cropArea(source.image.naturalWidth,source.image.naturalHeight,{...crop,zoom});setCrop({x:a.x,y:a.y,zoom});}}/></label>
      <p className="muted" id={help}>{t("Зургаа чирж эсвэл гарын сумаар дугуй хүрээнд тааруулна. 1:1")}</p>
    </>:value.imageUrl&&<img className="medal-photo-preview" src={value.imageUrl} alt={t("Медалийн зураг")}/>}
    <div className="medal-photo-actions"><button type="button" className="btn btn-quiet" disabled={loading||disabled} onClick={()=>input.current?.click()}>{loading?t("Зураг ачаалж байна…"):t(source||value.imageUrl?"Зураг солих":"Зураг сонгох")}</button>{(source||value.imageUrl)&&<ProfileAction icon="trash" label={t("Зургийг арилгах")} disabled={loading||disabled} onClick={()=>{request.current++;setSource(null);onChange({});}}/>}</div>
    {available===false&&<p className="muted" role="status">{t("Файлаас зураг хадгалах боломж одоогоор идэвхгүй байна.")}</p>}
  </div>;
}
