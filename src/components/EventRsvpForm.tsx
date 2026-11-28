import {useState} from 'react';
import {useMutation} from '@tanstack/react-query';
import {experienceOf,type RsvpDetails} from '../lib/event-options';
import {rsvp} from '../server/events';
import type {EventDetail,EventItem} from '../server/types';
import {useLanguage,translate as t} from '../lib/i18n';
import {Modal,Select,toastError} from './ui';
export function EventRsvpForm({event,onSaved,onClose}:{event:EventDetail;onSaved:(item:EventItem)=>void;onClose:()=>void}){
 useLanguage();const o=experienceOf(event.experience),[d,setD]=useState<RsvpDetails>(()=>({...event.my?.details}));
 const put=(change:Partial<RsvpDetails>)=>setD(v=>({...v,...change}));
 const send=useMutation({mutationFn:()=>rsvp({data:{eventId:event.id,status:'going',details:d}}),onSuccess:onSaved,onError:toastError});
 const valid=(!o.distances.length||!!d.distance)&&(!o.paces.length||!!d.pace)&&o.questions.every(q=>!!d.answers?.[q]?.trim());
 return <Modal title={t('Бүртгэлээ баталгаажуулах')} onClose={()=>{if(!send.isPending)onClose();}}>
  <form className="event-form-stack" onSubmit={e=>{e.preventDefault();if(valid&&!send.isPending)send.mutate();}}>
   <p className="muted">{event.title}{o.approval?` · ${t('Зохион байгуулагч хүсэлтийг хянана.')}`:''}</p>
   {o.distances.length>0&&<div className="field"><span>{t('Сонгосон зай')}</span><Select label={t('Сонгосон зай')} value={d.distance??null} options={o.distances.map(v=>({value:v,label:v}))} onChange={distance=>put({distance})}/></div>}
   {o.paces.length>0&&<div className="field"><span>{t('Хурдны бүлэг')}</span><Select label={t('Хурдны бүлэг')} value={d.pace??null} options={o.paces.map(v=>({value:v,label:v}))} onChange={pace=>put({pace})}/></div>}
   {o.maxPlusOnes>0&&<div className="field"><span>{t('Нэмэлт хүн')}</span><Select label={t('Нэмэлт хүн')} value={d.plusOnes??0} options={Array.from({length:o.maxPlusOnes+1},(_,i)=>({value:i,label:i?`+${i}`:t('Зөвхөн би')}))} onChange={plusOnes=>put({plusOnes})}/></div>}
   {o.questions.map(q=><label className="field" key={q}><span>{q} *</span><textarea className="input" required maxLength={1000} value={d.answers?.[q]??''} onChange={e=>put({answers:{...d.answers,[q]:e.target.value}})}/></label>)}
   <label className="event-check"><input type="checkbox" checked={d.firstTime??false} onChange={e=>put({firstTime:e.target.checked})}/>{t('Анх удаа оролцож байна')}</label>
   <label className="event-check"><input type="checkbox" checked={d.notify??true} onChange={e=>put({notify:e.target.checked})}/>{t('Дотоод мэдэгдэл, сануулга авах')}</label>
   <p className="muted">{t('{0} хүний бүртгэл',1+(d.plusOnes??0))}{event.seatsLeft===0?` · ${t('Хүлээлгийн жагсаалт')}`:''}</p>
   {send.isError&&<p role="alert" className="muted">{t('Бүртгэлийг хадгалж чадсангүй. Мэдээллээ шалгаад дахин оролдоно уу.')}</p>}
   <div className="ev-actions"><button className="btn" disabled={send.isPending||!valid}>{send.isPending?t('Хадгалж байна…'):t('Баталгаажуулах')}</button><button type="button" className="btn btn-quiet" disabled={send.isPending} onClick={onClose}>{t('Болих')}</button></div>
  </form>
 </Modal>;
}
