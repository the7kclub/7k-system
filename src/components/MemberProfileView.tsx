import {ClubGlyph} from "./ClubGlyph";
import {achievementGlyph} from "../lib/club-glyphs";
import {useState} from "react";
import {useMutation,useQueryClient,useIsMutating} from "@tanstack/react-query";
import {Link} from "@tanstack/react-router";
import {useLanguage,translate as t} from "../lib/i18n";
import {fullDate as fullDay} from "../lib/format";
import {saveMemberDetails} from "../server/members";
import type {MemberProfile} from "../server/member-types";
import type {AttendanceRow} from "../server/types";
import {MemberAvatar,ImagePicker,type ImageValue} from "./MemberBasics";
import {toast,toastError} from "./ui";
import {RaceDialog} from "./races/RaceDialog";
import {AnimatedSegments} from "./AnimatedSegments";
import {ProfileAction,ProfileActionContent} from "./ProfileAction";
import {MedalShowcase} from "./MedalShowcase";

export function MemberProfileView({profile:p,section,onSection,activeMedal,onMedal}:{profile:MemberProfile;section:string;onSection:(v:string)=>void;activeMedal?:number;onMedal:(id:number,replace?:boolean)=>void}){
  useLanguage();const [editing,setEditing]=useState(false),cache=useQueryClient();
  const refresh=async()=>{await Promise.all([cache.invalidateQueries({queryKey:["member"]}),cache.invalidateQueries({queryKey:["members"]}),cache.invalidateQueries({queryKey:["profile"]}),cache.invalidateQueries({queryKey:["event"]}),cache.invalidateQueries({queryKey:["leaders"]}),cache.invalidateQueries({queryKey:["me"]})]);};
  const nav=[{id:"medals",label:t("Медалиуд")},{id:"events",label:t("Оролцсон эвент")},{id:"shared",label:t("Хамт оролцсон")},{id:"badges",label:t("Амжилтын тэмдэг")}];
  const stats=<nav className="member-stat-links" aria-label={t("Гүйлтийн үзүүлэлт")}><button onClick={()=>onSection("events")}><strong>{p.stats.attendanceCount}</strong>{t("Нийт ирц")}</button><button onClick={()=>onSection("events")}><strong>{p.stats.totalKm}</strong>{t("Нийт зай")} · {t("км")}</button><button onClick={()=>onSection("badges")}><strong>{p.achievements.filter(b=>b.earnedAt).length}</strong>{t("Амжилтын тэмдэг")}</button></nav>;
  return <div className="member-profile">
    <header className="member-profile-head">{section!=="medals"&&<MemberAvatar name={p.name} src={p.avatarUrl} large/>}<div className="member-profile-identity"><p className="label">{p.clubId}</p><h1>{p.name}</h1><p className="muted">{t("Гишүүн болсон")} · {fullDay(p.joinedAt)}</p><div className="member-socials">{p.instagramUrl&&<a className="rc-text-link" href={p.instagramUrl} target="_blank" rel="noopener noreferrer">Instagram ↗</a>}{p.stravaUrl&&<a className="rc-text-link" href={p.stravaUrl} target="_blank" rel="noopener noreferrer">Strava ↗</a>}</div></div>
      {p.isOwn&&<div className="member-head-actions"><Link className="btn btn-quiet" to="/profile/create">{t("Пост / Стори")}</Link><ProfileAction icon="edit" label={t("Профайл засах")} onClick={()=>setEditing(true)}/><Link className="pro-icon-action" aria-label={t("Миний самбар")} to="/profile"><ProfileActionContent icon="dashboard" label={t("Миний самбар")}/></Link></div>}
    </header>
    {section!=="medals"&&stats}
    <AnimatedSegments className="member-sections" label={t("Профайлын хэсгүүд")}>{nav.filter(n=>!p.isOwn||n.id!=="shared").map(n=><button key={n.id} className="btn btn-quiet" aria-pressed={section===n.id} onClick={()=>onSection(n.id)}>{n.label}</button>)}</AnimatedSegments>
    <section className="member-content" aria-label={nav.find(n=>n.id===section)?.label}>
      {(section==="events"||section==="shared")&&<MemberEvents rows={section==="shared"?p.sharedEvents:p.history} shared={section==="shared"}/>}
      {section==="badges"&&<><p className="muted">{t("Клубын ирцээс олгосон амжилтууд.")}</p><ul className="member-badges">{p.achievements.map(b=><li key={b.key} data-earned={!!b.earnedAt}><span className="member-badge-mark" aria-hidden="true"><ClubGlyph name={achievementGlyph(b.key)}/></span><div><h2>{t(b.title)}</h2><p>{t(b.description)}</p><small>{b.earnedAt?`${t("Хүрсэн")} · ${fullDay(b.earnedAt)}`:t("Дараагийн зорилго")}</small></div></li>)}</ul></>}
      {section==="medals"&&<MedalShowcase name={p.name} avatarUrl={p.avatarUrl} medals={p.medals} own={p.isOwn} activeId={activeMedal} onSelect={onMedal}/>}
    </section>
    {section==="medals"&&stats}
    {editing&&<EditMember profile={p} onClose={()=>setEditing(false)} onSaved={refresh}/>}
  </div>;
}
function MemberEvents({rows,shared}:{rows:AttendanceRow[];shared:boolean}){
  useLanguage();return rows.length?<ul className="member-events">{rows.map(e=><li key={e.eventId}><div><p className="label">{fullDay(e.date)}</p><h2><Link className="member-link" to="/events/$eventId" params={{eventId:String(e.eventId)}}>{e.title}</Link></h2><p className="muted">{e.distanceKm} {t("км")}</p></div><Link className="btn btn-quiet" to="/community" search={{tab:"memories",album:e.eventId}}>{t("Зургийн цомог")}</Link></li>)}</ul>:<p className="member-status">{shared?t("Хамт оролцсон эвент одоогоор алга."):t("Ирцийн түүх одоогоор алга.")}</p>;
}
function EditMember({profile:p,onClose,onSaved}:{profile:MemberProfile;onClose:()=>void;onSaved:()=>Promise<void>}){
  useLanguage();const uploading=useIsMutating({mutationKey:["member-image-upload"]});const [name,setName]=useState(p.name),[image,setImage]=useState<ImageValue>({assetId:p.avatarAssetId??undefined,imageUrl:p.avatarUrl??undefined}),[instagram,setInstagram]=useState(p.instagramUrl),[strava,setStrava]=useState(p.stravaUrl);
  const save=useMutation({mutationFn:()=>saveMemberDetails({data:{...image,name,instagramUrl:instagram,stravaUrl:strava}}),onSuccess:async()=>{await onSaved();onClose();toast(t("Профайл хадгалагдлаа."));},onError:toastError});
  return <RaceDialog label={t("Профайл засах")} onClose={()=>{if(!save.isPending&&!uploading)onClose();}}><form className="member-edit-form" onSubmit={e=>{e.preventDefault();if(!save.isPending&&!uploading)save.mutate();}}><label className="field"><span>{t("Нэр")}</span><input className="input" value={name} required maxLength={200} onChange={e=>setName(e.target.value)}/></label><ImagePicker compactActions label={t("Профайлын зураг")} purpose="avatar" value={image} onChange={setImage}/><label className="field"><span>Instagram</span><input className="input" type="url" placeholder="https://www.instagram.com/…" value={instagram} maxLength={500} onChange={e=>setInstagram(e.target.value)}/></label><label className="field"><span>Strava</span><input className="input" type="url" placeholder="https://www.strava.com/athletes/…" value={strava} maxLength={500} onChange={e=>setStrava(e.target.value)}/></label><p className="muted">{t("Эдгээр мэдээлэл клубын бусад гишүүнд харагдана.")}</p><button className="btn" disabled={save.isPending||!!uploading}>{save.isPending?t("Хадгалж байна…"):t("Хадгалах")}</button></form></RaceDialog>;
}
