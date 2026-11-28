import {useState} from 'react';
import {Link} from '@tanstack/react-router';
import {useMutation,useQueryClient} from '@tanstack/react-query';
import {addComment} from '../server/events';
import {publishAnnouncement,moderatePost} from '../server/event-ecosystem';
import {useAuth} from '../lib/auth';
import {useLanguage,translate as t} from '../lib/i18n';
import {dayMonth,time} from '../lib/format';
import type {EventDetail,EventComment} from '../server/types';
import {MemberLink,MemberAvatar} from './MemberBasics';
import {Confirm,Modal,toast,toastError} from './ui';
export function EventDiscussion({event:ev,before}:{event:EventDetail;before?:number}){
 useLanguage();const {user}=useAuth(),staff=user?.role==='admin'||user?.role==='organizer',cache=useQueryClient(),[body,setBody]=useState(''),[announcement,setAnnouncement]=useState(false),[editing,setEditing]=useState<EventComment|null>(null),[editText,setEditText]=useState(''),[removing,setRemoving]=useState<EventComment|null>(null);
 const refresh=()=>void cache.invalidateQueries({queryKey:['event',ev.id]});
 const post=useMutation({mutationFn:async():Promise<EventComment>=>announcement?publishAnnouncement({data:{eventId:ev.id,body}}):addComment({data:{eventId:ev.id,body}}),onSuccess:()=>{setBody('');refresh();},onError:toastError});
 const change=useMutation({mutationFn:(v:{id:number;action:'edit'|'delete'|'report';body?:string})=>moderatePost({data:v}),onSuccess:(_r,v)=>{setEditing(null);setRemoving(null);if(v.action==='report')toast(t('Мэдэгдлийг зохион байгуулагчид хүргэлээ.'));refresh();},onError:toastError});
 const render=(c:EventComment)=><li key={c.id} className="ev-msg"><MemberLink clubId={c.clubId} ariaLabel={t("{0} · Профайл үзэх",c.name)}><MemberAvatar name={c.name} src={c.avatarUrl}/></MemberLink><div><p className="ev-msg-who"><MemberLink clubId={c.clubId}>{c.name}</MemberLink><small>{dayMonth(c.createdAt)} · {time(c.createdAt)}{c.editedAt?` · ${t('Зассан')}`:''}</small></p>{c.announcement&&<p className="label">{t('Зохион байгуулагчийн зарлал')}</p>}<p className="ev-msg-body">{c.body}</p>{!!c.reportCount&&<p className="muted">{t('{0} мэдэгдэл',c.reportCount)}</p>}<div className="ev-actions">{c.canEdit?<><button className="link" onClick={()=>{setEditing(c);setEditText(c.body);}}>{t('Засах')}</button><button className="link" onClick={()=>setRemoving(c)}>{t('Устгах')}</button></>:user&&<button className="link" disabled={change.isPending} onClick={()=>change.mutate({id:c.id,action:'report'})}>{t('Зөрчил мэдэгдэх')}</button>}</div></div></li>;
 return <>
 {(ev.announcements?.length??0)>0&&<section className="ev-block"><h2>{t('Зарлал')}</h2><ul className="ev-msgs">{ev.announcements!.map(render)}</ul></section>}
 {(ev.experience?.feed||staff)&&<section className="ev-block"><h2>{t('Хэлэлцүүлэг')}</h2>
 {ev.canPost&&<form className="event-form-stack" onSubmit={e=>{e.preventDefault();if(body.trim()&&!post.isPending)post.mutate();}}><textarea className="input" aria-label={t('Мессеж')} placeholder={t('Гүйгчдэд хэлэх үг…')} maxLength={announcement?3000:1000} value={body} onChange={e=>setBody(e.target.value)} disabled={post.isPending}/>{staff&&<label className="event-check"><input type="checkbox" checked={announcement} onChange={e=>setAnnouncement(e.target.checked)}/>{t('Зарлал болгон нийтлэх')}</label>}<button className="btn" disabled={post.isPending||!body.trim()}>{post.isPending?t('Хадгалж байна…'):t('Нийтлэх')}</button></form>}
 {!ev.canPost&&<p className="muted">{t('Мессеж бичихийн тулд арга хэмжээнд бүртгүүлнэ үү.')}</p>}
 {ev.comments.length?<ul className="ev-msgs">{ev.comments.map(render)}</ul>:<p className="empty">{t('Одоогоор мессеж алга. Хамт гүйх хүмүүстээ мэндээ үлдээгээрэй.')}</p>}
 <div className="ev-actions">{before&&<Link className="link" to="/events/$eventId" params={{eventId:String(ev.id)}} search={{}} resetScroll={false}>{t('Сүүлийн мессежүүд')}</Link>}{ev.hasMoreComments&&<Link className="link" to="/events/$eventId" params={{eventId:String(ev.id)}} search={{before:ev.comments.at(-1)?.id}} resetScroll={false}>{t('Өмнөх мессежүүд')}</Link>}</div>
 </section>}
 {editing&&<Modal title={t('Мессеж засах')} onClose={()=>{if(!change.isPending)setEditing(null);}}><form className="event-form-stack" onSubmit={e=>{e.preventDefault();if(editText.trim()&&!change.isPending)change.mutate({id:editing.id,action:'edit',body:editText});}}><textarea className="input" aria-label={t('Мессеж')} value={editText} maxLength={editing.announcement?3000:1000} onChange={e=>setEditText(e.target.value)}/><button className="btn" disabled={change.isPending||!editText.trim()}>{t('Хадгалах')}</button></form></Modal>}
 {removing&&<Confirm title={t('Мессежийг устгах уу?')} yes={t('Устгах')} onYes={()=>{if(!change.isPending)change.mutate({id:removing.id,action:'delete'});}} onNo={()=>{if(!change.isPending)setRemoving(null);}}/>}
 </>;
}
