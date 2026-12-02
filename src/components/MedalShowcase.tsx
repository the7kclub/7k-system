import {useState} from "react";
import {useQueryClient} from "@tanstack/react-query";
import type {Medal} from "../server/member-types";
import {useLanguage,translate as t} from "../lib/i18n";
import {EditMedal} from "./EditMedal";
import {MedalOrbit,type MedalOrbitProps} from "./MedalOrbit";

export function MedalShowcase({name,avatarUrl,medals,own,activeId,onSelect}:MedalOrbitProps&{own:boolean}){
  useLanguage();const cache=useQueryClient(),[editing,setEditing]=useState<Medal|"new"|null>(null);
  const refresh=async()=>{await Promise.all([cache.invalidateQueries({queryKey:["member"]}),cache.invalidateQueries({queryKey:["members"]})]);};
  return <section className="medal-showcase" aria-label={t("Медалиуд")}>
    <header className="medal-showcase-head"><div><p className="label">7K · {t("Барианд хүрсэн түүх")}</p><h2>{t("Медалиуд")}</h2></div>{own&&<button type="button" className="btn" onClick={()=>setEditing("new")}>{t("Медаль нэмэх")}</button>}</header>
    <MedalOrbit name={name} avatarUrl={avatarUrl} medals={medals} activeId={activeId} onSelect={onSelect} onEdit={own?setEditing:undefined}/>
    {!medals.length&&<p className="medal-showcase-empty">{t("Медаль хараахан нэмээгүй байна.")}</p>}
    {editing&&<EditMedal medal={editing==="new"?undefined:editing} onClose={()=>setEditing(null)} onSaved={refresh}/>}
  </section>;
}
