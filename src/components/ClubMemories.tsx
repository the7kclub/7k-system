import {useState} from "react";
import {Link} from "@tanstack/react-router";
import {useMutation,useQuery,useQueryClient,useIsMutating} from "@tanstack/react-query";
import {listAlbums,getAlbum,addAlbumPhoto,deleteAlbumPhoto} from "../server/members";
import {listPublicEvents} from "../server/events";
import {useAuth} from "../lib/auth";
import {useLanguage,translate as t} from "../lib/i18n";
import {fullDate as fullDay,parts} from "../lib/format";
import {ImagePicker,MemberLink,MembersGate,type ImageValue} from "./MemberBasics";
import {Confirm,DemoChip,Select,toast,toastError} from "./ui";
import {RaceDialog} from "./races/RaceDialog";

interface MemorySearch {album?:number;photo?:number;year?:number;page?:number}
export function ClubMemories({search,onChange}:{search:MemorySearch;onChange:(change:MemorySearch)=>void}){
  useLanguage();const {user}=useAuth(),albums=useQuery({queryKey:["albums",user?.id],queryFn:()=>listAlbums({data:{}}),enabled:!!user}),events=useQuery({queryKey:["events","public"],queryFn:()=>listPublicEvents()});
  const [choice,setChoice]=useState<number|null>(null);
  const past=(events.data??[]).filter(e=>Date.parse(e.startsAt)<Date.now());
  const years=[...new Set([...(albums.data??[]).map(a=>parts(a.date).y),...(search.year?[search.year]:[])])].sort((a,b)=>b-a);
  return <div className="wrap club-memories"><MembersGate>{search.album?<AlbumView eventId={search.album} page={search.page??1} onPage={page=>onChange({...search,page,photo:undefined})} photoId={search.photo} onPhoto={photo=>onChange({...search,photo})} onBack={()=>onChange({year:search.year})}/>:<>
    <div className="memory-heading"><div><h2>{t("Клубын дурсамж")}</h2><p className="muted">{t("Хамтдаа гүйсэн өдрүүд, нэг цомогт.")}</p></div><Select label={t("Он")} value={search.year??"all"} options={[{value:"all",label:t("Бүх цаг үе")},...years.map(y=>({value:y,label:String(y)}))]} onChange={value=>onChange({year:value==="all"?undefined:Number(value)})}/></div>
    <div className="memory-create"><Select label={t("Өнгөрсөн арга хэмжээ")} value={choice} placeholder={t("Арга хэмжээ сонгох")} options={past.map(e=>({value:e.id,label:`${fullDay(e.startsAt)} · ${e.title}`}))} onChange={setChoice}/><button className="btn btn-quiet" disabled={!choice} onClick={()=>{if(choice)onChange({...search,album:choice});}}>{t("Цомог нээх")}</button></div>
    {albums.isPending?<p className="member-status" role="status">{t("Ачааллаж байна…")}</p>:albums.isError?<div className="member-status"><p>{t("Цомгуудыг ачаалж чадсангүй.")}</p><button className="btn btn-quiet" onClick={()=>void albums.refetch()}>{t("Дахин ачаалах")}</button></div>:<><ul className="memory-albums">{albums.data.filter(a=>!search.year||parts(a.date).y===search.year).map(a=><li key={a.eventId}><button className="memory-album-card" onClick={()=>onChange({...search,album:a.eventId})}>{a.coverUrl&&<img src={a.coverUrl} alt={a.title} loading="lazy"/>}<span><small>{fullDay(a.date)}</small><strong>{a.title}</strong>{a.isDemo&&<DemoChip/>}<small>{a.place} · {t("{0} зураг",a.photoCount)}</small></span></button></li>)}</ul>{!albums.data.some(a=>!search.year||parts(a.date).y===search.year)&&<p className="member-status">{t("Одоогоор зургийн цомог алга. Өнгөрсөн арга хэмжээ сонгоод эхний зургаа нэмээрэй.")}</p>}</>}
  </>}</MembersGate></div>;
}
function AlbumView({eventId,photoId,onPhoto,onBack,page,onPage}:{page:number;onPage:(page:number)=>void;eventId:number;photoId?:number;onPhoto:(id?:number)=>void;onBack:()=>void}){
  useLanguage();const {user}=useAuth(),cache=useQueryClient(),[adding,setAdding]=useState(false),[removing,setRemoving]=useState<number|null>(null);
  const query=useQuery({queryKey:["album",eventId,user?.id,page,photoId],queryFn:()=>getAlbum({data:{eventId,page,photoId}}),enabled:!!user,placeholderData:previous=>previous});
  const refresh=async()=>{await Promise.all([cache.invalidateQueries({queryKey:["album",eventId]}),cache.invalidateQueries({queryKey:["albums"]})]);};
  const remove=useMutation({mutationFn:(id:number)=>deleteAlbumPhoto({data:{id}}),onSuccess:async()=>{if(removing===photoId)onPhoto(undefined);setRemoving(null);await refresh();toast(t("Зураг устгалаа."));},onError:toastError});
  if(query.isPending)return <p className="member-status" role="status">{t("Ачааллаж байна…")}</p>;
  if(query.isError)return <div className="member-status"><p>{t("Цомгийг ачаалж чадсангүй.")}</p><button className="btn btn-quiet" onClick={()=>void query.refetch()}>{t("Дахин ачаалах")}</button><button className="link" onClick={onBack}>{t("Бүх цомог")}</button></div>;
  const a=query.data,currentPage=a.page??page,index=a.photos.findIndex(p=>p.id===photoId),photo=index>=0?a.photos[index]:null;
  return <section className="memory-album"><button className="rc-text-link" onClick={onBack}>← {t("Бүх цомог")}</button><header className="memory-heading"><div><p className="label">{fullDay(a.date)} · {a.place}</p><h2>{a.title}</h2>{a.isDemo&&<DemoChip/>}<Link className="rc-text-link" to="/events/$eventId" params={{eventId:String(a.eventId)}}>{t("Арга хэмжээний хуудас")} ↗</Link></div><button className="btn" disabled={!a.canUpload} onClick={()=>setAdding(v=>!v)} aria-expanded={adding}>{adding?t("Болих"):t("Зураг нэмэх")}</button></header>
    {adding&&<PhotoForm eventId={eventId} onSaved={async()=>{await refresh();setAdding(false);}}/>}
    {!a.photos.length&&<p className="member-status">{t("Энэ цомогт зураг алга. Эхний зургаа нэмээрэй.")}</p>}
    <ul className="memory-photos">{a.photos.map(p=><li key={p.id}><button className="memory-photo-open" onClick={()=>onPhoto(p.id)} aria-label={p.caption||t("Зураг нээх")}><img src={p.imageUrl} alt={p.caption||a.title} loading="lazy"/></button><div className="memory-photo-caption">{p.caption&&<p>{p.caption}</p>}<MemberLink clubId={p.author.clubId}>{p.author.name}</MemberLink>{p.canDelete&&<button className="link" onClick={()=>setRemoving(p.id)}>{t("Устгах")}</button>}</div></li>)}</ul>
    {(a.pages??1)>1&&<nav className="memory-photo-nav" aria-label={t("Цомгийн хуудас")}><button className="btn btn-quiet" disabled={currentPage<=1} onClick={()=>onPage(currentPage-1)}>{t("Өмнөх")}</button><span>{currentPage} / {a.pages}</span><button className="btn btn-quiet" disabled={currentPage>=(a.pages??1)} onClick={()=>onPage(currentPage+1)}>{t("Дараах")}</button></nav>}
    {photo&&<RaceDialog label={a.title} onClose={()=>onPhoto(undefined)}><figure className="memory-lightbox"><img src={photo.imageUrl} alt={photo.caption||a.title}/><figcaption><a className="btn btn-quiet" href={photo.imageUrl} download target="_blank" rel="noopener">{t("Зураг татах")} ↗</a>{photo.caption&&<p>{photo.caption}</p>}<MemberLink clubId={photo.author.clubId}>{photo.author.name}</MemberLink></figcaption></figure><nav className="memory-photo-nav" aria-label={t("Зураг солих")}><button className="btn btn-quiet" disabled={index===0} onClick={()=>onPhoto(a.photos[index-1].id)}>← {t("Өмнөх")}</button><span>{index+1} / {a.photos.length}</span><button className="btn btn-quiet" disabled={index===a.photos.length-1} onClick={()=>onPhoto(a.photos[index+1].id)}>{t("Дараах")} →</button></nav></RaceDialog>}
    {photoId&&!photo&&<p className="member-status">{t("Зураг олдсонгүй.")} <button className="link" onClick={()=>onPhoto(undefined)}>{t("Цомог руу буцах")}</button></p>}
    {removing&&<Confirm title={t("Зургийг устгах уу?")} yes={remove.isPending?t("Устгаж байна…"):t("Устгах")} onYes={()=>{if(!remove.isPending)remove.mutate(removing);}} onNo={()=>{if(!remove.isPending)setRemoving(null);}}/>}
  </section>;
}
function PhotoForm({eventId,onSaved}:{eventId:number;onSaved:()=>Promise<void>}){
  useLanguage();const uploading=useIsMutating({mutationKey:["member-image-upload"]});const [image,setImage]=useState<ImageValue>({}),[caption,setCaption]=useState("");const add=useMutation({mutationFn:()=>addAlbumPhoto({data:{...image,eventId,caption}}),onSuccess:async()=>{await onSaved();toast(t("Зураг нэмлээ."));},onError:toastError});
  return <form className="memory-photo-form" onSubmit={e=>{e.preventDefault();if(!add.isPending&&!uploading)add.mutate();}}><ImagePicker label={t("Цомгийн зураг")} purpose="event" value={image} onChange={setImage}/><label className="field"><span>{t("Тайлбар")}</span><textarea className="input" value={caption} maxLength={500} onChange={e=>setCaption(e.target.value)}/></label><p className="muted">{t("Клубын гишүүдэд харагдах зураг нэмэгдэнэ.")}</p><button className="btn" disabled={add.isPending||!!uploading||!image.imageUrl}>{add.isPending?t("Хадгалж байна…"):t("Зураг нэмэх")}</button></form>;
}
export function EventAlbumLink({eventId,past}:{eventId:number;past:boolean}){
  useLanguage();const {user}=useAuth(),query=useQuery({queryKey:["album",eventId,user?.id],queryFn:()=>getAlbum({data:{eventId}}),enabled:past&&!!user});
  if(!past||query.isError)return null;
  return <section className="ev-block memory-event-preview"><h2>{t("Гүйлтийн дурсамж")}</h2><p className="muted">{t("Энэ өдрийн зураг, хамт олны дурсамж.")}</p>{query.data&&query.data.photos.length>0&&<div className="memory-event-strip">{query.data.photos.slice(0,4).map(p=><Link key={p.id} to="/community" search={{tab:"memories",album:eventId,photo:p.id}}><img src={p.imageUrl} alt={p.caption||query.data.title} loading="lazy"/></Link>)}</div>}<Link className="btn btn-quiet" to="/community" search={{tab:"memories",album:eventId}}>{t("Зургийн цомог")}{query.data&&query.data.photoCount>0?` · ${t("{0} зураг",query.data.photoCount)}`:""}</Link></section>;
}
