import {useRef,useState,type ReactNode} from "react";
import {Link,useLocation} from "@tanstack/react-router";
import {useMutation,useQuery} from "@tanstack/react-query";
import {useAuth} from "../lib/auth";
import {useLanguage,translate as t} from "../lib/i18n";
import {initials} from "../lib/format";
import {imageUploadsAvailable,uploadMemberImage} from "../server/members";
import {safeImageUrl} from "../lib/member-input";
import {ProfileAction} from "./ProfileAction";
import {toastError} from "./ui";

export function MemberAvatar({name,src,large=false}:{name:string;src?:string|null;large?:boolean}){
  const [failed,setFailed]=useState<string|null>(null);
  return <span className={`member-avatar${large?" member-avatar--large":""}`} aria-hidden="true"><span>{initials(name)||"7K"}</span>{src&&failed!==src&&<img src={src} alt="" loading="lazy" onError={()=>setFailed(src)}/>}</span>;
}
export function MemberLink({clubId,children,className,ariaLabel}:{clubId:string;children:ReactNode;className?:string;ariaLabel?:string}){return <Link aria-label={ariaLabel} className={className??"member-link"} to="/members/$clubId" params={{clubId}}>{children}</Link>;}
export function MembersGate({children}:{children:ReactNode}){
  useLanguage();const {user,loading}=useAuth(),{href}=useLocation();
  if(loading)return <p className="member-status" role="status">{t("Ачааллаж байна…")}</p>;
  if(!user)return <section className="member-gate"><h2>{t("Клубын гишүүдэд")}</h2><p>{t("Гишүүдийн профайл болон дурсамжийн зургийг үзэхийн тулд нэвтэрнэ үү.")}</p><Link className="btn" to="/login" search={{next:href}}>{t("Нэвтрэх")}</Link></section>;
  return <>{children}</>;
}
export interface ImageValue {assetId?:string;imageUrl?:string}
export function ImagePicker({value,onChange,purpose,label,compactActions=false}:{value:ImageValue;onChange:(v:ImageValue)=>void;purpose:"avatar"|"medal"|"event";label:string;compactActions?:boolean}){
  useLanguage();const ref=useRef<HTMLInputElement>(null),availability=useQuery({queryKey:["image-uploads"],queryFn:()=>imageUploadsAvailable()});
  const send=useMutation({mutationKey:["member-image-upload"],mutationFn:async(file:File)=>{if(file.size>8*1024*1024)throw new Error(t("Зураг 8 МБ-аас бага байх ёстой."));const form=new FormData();form.set("file",file);form.set("purpose",purpose);return uploadMemberImage({data:form});},onSuccess:onChange,onError:toastError});
  let preview="";try{preview=value.assetId?value.imageUrl??"":safeImageUrl(value.imageUrl??"");}catch{}
  return <div className="member-image-picker"><p className="label">{label}</p>{preview&&<img className="member-image-preview" src={preview} alt={label}/>}
    {availability.data?.available&&<><input hidden type="file" accept="image/jpeg,image/png,image/webp" ref={ref} onChange={e=>{const file=e.target.files?.[0];if(file)send.mutate(file);e.target.value="";}}/><button type="button" className="btn btn-quiet" disabled={send.isPending} onClick={()=>ref.current?.click()}>{send.isPending?t("Зураг оруулж байна…"):t("Зураг сонгох")}</button></>}
    <label className="field"><span>{t("Зургийн HTTPS холбоос")}</span><input className="input" type="url" inputMode="url" placeholder="https://…" aria-label={label+" · "+t("Зургийн HTTPS холбоос")} value={value.assetId?"":value.imageUrl??""} disabled={send.isPending} onChange={e=>onChange({imageUrl:e.target.value})}/></label>
    {!availability.data?.available&&<small className="muted">{t("Файлаас зураг оруулах боломж одоогоор идэвхгүй. HTTPS холбоос ашиглана уу.")}</small>}
    {value.imageUrl&&(compactActions?<ProfileAction icon="trash" label={t("Зургийг арилгах")} align="start" disabled={send.isPending} onClick={()=>onChange({})}/>:<button type="button" className="link" disabled={send.isPending} onClick={()=>onChange({})}>{t("Зургийг арилгах")}</button>)}
  </div>;
}
