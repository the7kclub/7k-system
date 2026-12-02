import {useRef,useState,type FormEvent} from "react";
import {useMutation,useQuery} from "@tanstack/react-query";
import {useLanguage,translate as t} from "../lib/i18n";
import {parts} from "../lib/format";
import {deleteMedal,imageUploadsAvailable,saveMedal,uploadMemberImage} from "../server/members";
import type {Medal} from "../server/member-types";
import type {ImageValue} from "./MemberBasics";
import {ProfileAction} from "./ProfileAction";
import {Select,toast,toastError} from "./ui";
import {RaceDialog} from "./races/RaceDialog";
import {MedalPhotoPicker,type MedalPhotoHandle} from "./MedalPhotoPicker";

export function EditMedal({medal,onClose,onSaved}:{medal?:Medal;onClose:()=>void;onSaved:()=>Promise<void>}){
  useLanguage();const currentYear=parts(new Date()).y,photo=useRef<MedalPhotoHandle>(null);
  const [race,setRace]=useState(medal?.raceName||medal?.title||""),[year,setYear]=useState(medal?.earnedYear??(medal?.earnedOn?Number(medal.earnedOn.slice(0,4)):currentYear));
  const [image,setImage]=useState<ImageValue>({assetId:medal?.assetId??undefined,imageUrl:medal?.imageUrl??undefined}),[photoStatus,setPhotoStatus]=useState({loading:false,hasFile:false});
  const [confirming,setConfirming]=useState(false);
  const deleteTrigger=useRef<HTMLButtonElement>(null);
  const remove=useMutation({mutationFn:()=>deleteMedal({data:{id:medal!.id}}),onSuccess:async()=>{await onSaved();onClose();toast(t("Медаль устгалаа."));},onError:toastError});
  const cancelDelete=()=>{setConfirming(false);requestAnimationFrame(()=>deleteTrigger.current?.focus());};
  const availability=useQuery({queryKey:["image-uploads"],queryFn:()=>imageUploadsAvailable()});
  const save=useMutation({mutationFn:async()=>{
    let next=image;const file=await photo.current?.getFile();
    if(file){const form=new FormData();form.set("file",file);form.set("purpose","medal");next=await uploadMemberImage({data:form});setImage(next);photo.current?.clearPending();}
    await saveMedal({data:{...next,id:medal?.id,title:medal?.title??race,raceName:race,earnedYear:year,earnedOn:medal?.earnedOn?.startsWith(String(year))?medal.earnedOn:undefined,distance:medal?.distance??""}});
  },onSuccess:async()=>{await onSaved();onClose();toast(t("Медаль хадгалагдлаа."));},onError:toastError});
  const blocked=save.isPending||remove.isPending||photoStatus.loading||!race.trim()||photoStatus.hasFile&&!availability.data?.available;
  const submit=(e:FormEvent)=>{e.preventDefault();if(!blocked)save.mutate();};
  return <RaceDialog label={confirming?t("Медалийг устгах уу?"):medal?t("Медаль засах"):t("Медаль нэмэх")} onClose={()=>{if(!save.isPending&&!remove.isPending&&!photoStatus.loading){if(confirming)cancelDelete();else onClose();}}}><form className="member-edit-form medal-edit-form" hidden={confirming} onSubmit={submit}><fieldset className="medal-edit-fields" disabled={save.isPending}>
    <label className="field"><span>{t("Уралдааны нэр")}</span><input className="input" required maxLength={200} value={race} disabled={save.isPending} onChange={e=>setRace(e.target.value)}/></label>
    <div className="field"><span>{t("Он")}</span><Select label={t("Медалийн он")} value={year} options={Array.from({length:currentYear-1900+1},(_,i)=>({value:currentYear-i,label:String(currentYear-i)}))} onChange={setYear}/></div>
    <MedalPhotoPicker ref={photo} value={image} onChange={setImage} onStatus={setPhotoStatus} available={availability.data?.available} disabled={save.isPending}/>
    <div className="medal-edit-actions"><button className="btn" disabled={blocked}>{save.isPending?t("Хадгалж байна…"):t("Хадгалах")}</button>{medal&&<ProfileAction ref={deleteTrigger} icon="trash" label={t("Медалийг устгах")} disabled={save.isPending||photoStatus.loading} onClick={()=>setConfirming(true)}/>}</div>
  </fieldset></form>{confirming&&<div className="medal-delete-confirm"><p>{medal?.raceName||medal?.title}</p><div className="medal-edit-actions"><button type="button" className="btn btn-quiet" autoFocus disabled={remove.isPending} onClick={cancelDelete}>{t("Болих")}</button><button type="button" className="btn" disabled={remove.isPending} onClick={()=>remove.mutate()}>{remove.isPending?t("Устгаж байна…"):t("Устгах")}</button></div></div>}</RaceDialog>;
}
