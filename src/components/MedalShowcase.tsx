import {useState} from "react";
import {useMutation,useQueryClient} from "@tanstack/react-query";
import type {Medal} from "../server/member-types";
import {deleteMedal} from "../server/members";
import {useLanguage,translate as t} from "../lib/i18n";
import {Confirm,toast,toastError} from "./ui";
import {EditMedal} from "./EditMedal";
import {MedalOrbit,type MedalOrbitProps} from "./MedalOrbit";

export function MedalShowcase({medals,own,activeId,onSelect}:MedalOrbitProps&{own:boolean}){
  useLanguage();const cache=useQueryClient();
  const [editing,setEditing]=useState<Medal|"new"|null>(null),[removing,setRemoving]=useState<Medal|null>(null);
  const refresh=async()=>{await Promise.all([cache.invalidateQueries({queryKey:["member"]}),cache.invalidateQueries({queryKey:["members"]})]);};
  const remove=useMutation({mutationFn:(id:number)=>deleteMedal({data:{id}}),onSuccess:async()=>{setRemoving(null);await refresh();toast(t("Медаль устгалаа."));},onError:toastError});
  return <section className="medal-showcase" aria-label={t("Медалиуд")}>
    <header className="medal-showcase-head"><div><p className="label">7K · {t("Барианд хүрсэн түүх")}</p><h2>{t("Медалиуд")}</h2></div>{own&&<button type="button" className="btn" onClick={()=>setEditing("new")}>{t("Медаль нэмэх")}</button>}</header>
    {medals.length?<MedalOrbit suspended={!!editing||!!removing} medals={medals} activeId={activeId} onSelect={onSelect} onEdit={own?setEditing:undefined} onDelete={own?setRemoving:undefined}/>:<div className="medal-showcase-empty"><svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m17 6 15 22L47 6M24 6l8 12 8-12"/><circle cx="32" cy="41" r="17"/><path d="m26 41 4 4 9-9"/></svg><p>{t("Медаль хараахан нэмээгүй байна.")}</p>{own&&<p className="muted">{t("Эхний медалиа нэмээд барианд хүрсэн түүхээ эхлүүлээрэй.")}</p>}</div>}
    {editing&&<EditMedal medal={editing==="new"?undefined:editing} onClose={()=>setEditing(null)} onSaved={refresh}/>}
    {removing&&<Confirm title={t("Медалийг устгах уу?")} body={removing.title} yes={remove.isPending?t("Устгаж байна…"):t("Устгах")} onYes={()=>{if(!remove.isPending)remove.mutate(removing.id);}} onNo={()=>{if(!remove.isPending)setRemoving(null);}}/>}
  </section>;
}
