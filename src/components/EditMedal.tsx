import {useState,type FormEvent} from "react";
import {useMutation,useIsMutating} from "@tanstack/react-query";
import {useLanguage,translate as t} from "../lib/i18n";
import {saveMedal} from "../server/members";
import type {Medal} from "../server/member-types";
import {ImagePicker,type ImageValue} from "./MemberBasics";
import {toast,toastError} from "./ui";
import {RaceDialog} from "./races/RaceDialog";
import {DateField} from "./races/DateField";
export function EditMedal({medal,onClose,onSaved}:{medal?:Medal;onClose:()=>void;onSaved:()=>Promise<void>}){
  useLanguage();const uploading=useIsMutating({mutationKey:["member-image-upload"]});const [title,setTitle]=useState(medal?.title??""),[race,setRace]=useState(medal?.raceName??""),[date,setDate]=useState(medal?.earnedOn??""),[distance,setDistance]=useState(medal?.distance??""),[image,setImage]=useState<ImageValue>({assetId:medal?.assetId??undefined,imageUrl:medal?.imageUrl??undefined});
  const save=useMutation({mutationFn:()=>saveMedal({data:{...image,id:medal?.id,title,raceName:race,earnedOn:date||undefined,distance}}),onSuccess:async()=>{await onSaved();onClose();toast(t("Медаль хадгалагдлаа."));},onError:toastError});
  const submit=(e:FormEvent)=>{e.preventDefault();if(!save.isPending&&!uploading)save.mutate();};
  return <RaceDialog label={medal?t("Медаль засах"):t("Медаль нэмэх")} onClose={()=>{if(!save.isPending&&!uploading)onClose();}}><form className="member-edit-form" onSubmit={submit}><label className="field"><span>{t("Медалийн нэр")}</span><input className="input" required maxLength={200} value={title} onChange={e=>setTitle(e.target.value)}/></label><label className="field"><span>{t("Уралдаан")}</span><input className="input" maxLength={200} value={race} onChange={e=>setRace(e.target.value)}/></label><div className="field"><span>{t("Авсан огноо")}</span><DateField value={date} onChange={setDate} fromYear={1950} optional/></div><label className="field"><span>{t("Зай")}</span><input className="input" maxLength={60} placeholder={"21.1 "+t("км")} value={distance} onChange={e=>setDistance(e.target.value)}/></label><ImagePicker label={t("Медалийн зураг")} purpose="medal" value={image} onChange={setImage}/><button className="btn" disabled={save.isPending||!!uploading||!title.trim()}>{save.isPending?t("Хадгалж байна…"):t("Хадгалах")}</button></form></RaceDialog>;
}
