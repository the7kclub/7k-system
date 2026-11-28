import {useQuery,useMutation,useQueryClient} from '@tanstack/react-query';
import {Link} from '@tanstack/react-router';
import {eventInbox,readNotification,notificationPreference} from '../server/event-ecosystem';
import {useLanguage,translate as t} from '../lib/i18n';
import {useAuth} from '../lib/auth';
import {dayMonth,time} from '../lib/format';
import {toastError} from './ui';
import type {EventDetail} from '../server/types';
const label=(kind:string)=>({reminder:t('Удахгүй эхэлнэ'),announcement:t('Зохион байгуулагчийн зарлал'),changed:t('Цаг, байршил эсвэл маршрут шинэчлэгдсэн'),cancelled:t('Арга хэмжээ цуцлагдсан'),promotion:t('Таны суудал баталгаажлаа'),approval:t('Хүсэлтийн төлөв шинэчлэгдсэн'),rsvp:t('Бүртгэлийн төлөв шинэчлэгдсэн')}[kind]??kind);
export function EventInbox(){
 useLanguage();const {user}=useAuth(),cache=useQueryClient(),q=useQuery({queryKey:['event-inbox',user?.id],queryFn:()=>eventInbox(),enabled:!!user,refetchInterval:60000});
 const read=useMutation({mutationFn:(id:number)=>readNotification({data:{id}}),onSuccess:()=>void cache.invalidateQueries({queryKey:['event-inbox']}),onError:toastError});
 if(!user)return null;
 return <details className="event-settings event-inbox"><summary>{t('Арга хэмжээний мэдэгдэл')} {q.data?.filter(n=>!n.read).length?`· ${q.data.filter(n=>!n.read).length}`:''}</summary>{q.isPending?<p role="status">{t('Ачааллаж байна…')}</p>:q.isError?<button className="link" onClick={()=>void q.refetch()}>{t('Дахин ачаалах')}</button>:!q.data.length?<p className="muted">{t('Одоогоор мэдэгдэл алга.')}</p>:<ul className="event-inbox-list">{q.data.map(n=><li key={n.id}><Link to="/events/$eventId" params={{eventId:String(n.eventId)}} onClick={()=>{if(!n.read)read.mutate(n.id);}}><strong>{n.title}</strong><span>{label(n.kind)}</span>{n.kind==='announcement'&&<span>{n.body}</span>}<small>{dayMonth(n.createdAt)} · {time(n.createdAt)}{!n.read?` · ${t('Шинэ')}`:''}</small></Link></li>)}</ul>}<p className="muted">{t('Сануулга дотоод мэдэгдэлд ирнэ. Имэйл, мессеж илгээхгүй.')}</p></details>;
}
export function EventNotificationPreference({event}:{event:EventDetail}){
 useLanguage();const cache=useQueryClient(),mut=useMutation({mutationFn:(notify:boolean)=>notificationPreference({data:{eventId:event.id,notify}}),onSuccess:()=>{void cache.invalidateQueries({queryKey:['event',event.id]});void cache.invalidateQueries({queryKey:['event-inbox']});},onError:toastError});
 if(!event.my?.status)return null;return <label className="event-check"><input type="checkbox" checked={event.my.details?.notify??true} disabled={mut.isPending} onChange={e=>mut.mutate(e.target.checked)}/>{t('Дотоод мэдэгдэл, сануулга авах')}</label>;
}
