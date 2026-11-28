import type {EventExperience} from '../../lib/event-options';
import {useLanguage,translate as t} from '../../lib/i18n';
import {Select} from '../ui';
import {Field,Switch} from './common';
export function EventSettings({value:o,onChange}:{value:EventExperience;onChange:(o:EventExperience)=>void}){
 useLanguage();const put=(v:Partial<EventExperience>)=>onChange({...o,...v});
 const toggles: {key:keyof EventExperience;label:string}[]=[{key:'showCounts',label:t('Оролцогчдын тоог харуулах')},{key:'showSelections',label:t('Оролцогчдын зай, хурдыг харуулах')},{key:'approval',label:t('Зохион байгуулагч зөвшөөрнө')},{key:'waitlist',label:t('Хүлээлгийн жагсаалт нээх')},{key:'allowMaybe',label:t('Магадгүй хариултыг зөвшөөрөх')},{key:'feed',label:t('Хэлэлцүүлэг нээх')},{key:'photosBefore',label:t('Арга хэмжээнээс өмнө зураг нэмэх')}];
 return <>
 <Field label={t('Харагдац ба бүртгэлийн тохиргоо')} wide><details className="event-settings"><summary>{t('Харагдац ба бүртгэлийн тохиргоо')}</summary><div className="event-form-stack">
  <Field label={t('Урилгын харагдац')}><Select label={t('Урилгын харагдац')} value={o.visibility} options={[{value:'public',label:t('Нийтэд')},{value:'unlisted',label:t('Зөвхөн холбоосоор')},{value:'members',label:t('Нэвтэрсэн гишүүдэд')}]} onChange={visibility=>put({visibility})}/></Field>
  <Field label={t('Оролцогчдын жагсаалт')}><Select label={t('Оролцогчдын жагсаалт')} value={o.guestList} options={[{value:'members',label:t('Нэвтэрсэн гишүүдэд')},{value:'attendees',label:t('Бүртгүүлсэн хүмүүст')},{value:'hidden',label:t('Зөвхөн зохион байгуулагчид')}]} onChange={guestList=>put({guestList})}/></Field>
  <Field label={t('Зургийн цомгийн харагдац')}><Select label={t('Зургийн цомгийн харагдац')} value={o.photos} options={[{value:'members',label:t('Нэвтэрсэн гишүүдэд')},{value:'attendees',label:t('Бүртгүүлсэн хүмүүст')},{value:'hidden',label:t('Зөвхөн зохион байгуулагчид')}]} onChange={photos=>put({photos})}/></Field>
  <Field label={t('Нэмэлт хүний дээд тоо')}><Select label={t('Нэмэлт хүний дээд тоо')} value={o.maxPlusOnes} options={Array.from({length:6},(_,n)=>({value:n,label:String(n)}))} onChange={maxPlusOnes=>put({maxPlusOnes})}/></Field>
  {toggles.map(x=><Field key={x.key} label={x.label}><Switch label={x.label} on={!!o[x.key]} onChange={v=>put({[x.key]:v})} yes={t('Тийм')} no={t('Үгүй')}/></Field>)}
  {(['distances','paces','questions'] as const).map(key=><label className="field" key={key}><span>{key==='distances'?t('Зайн сонголтууд'):key==='paces'?t('Хурдны бүлгүүд'):t('Бүртгэлийн шаардлагатай асуултууд')}</span><textarea className="input" rows={3} value={o[key].join('\n')} onChange={e=>put({[key]:e.target.value.split('\n')})}/><small className="muted">{t('Мөр бүрт нэг сонголт бичнэ.')}</small></label>)}
  <Field label={t('Сануулах хугацаа')}><Select label={t('Сануулах хугацаа')} value={o.reminders.length?'on':'off'} options={[{value:'on',label:t('24 ба 2 цагийн өмнө')},{value:'off',label:t('Сануулахгүй')}]} onChange={v=>put({reminders:v==='on'?[24,2]:[]})}/><p className="muted">{t('Сануулга дотоод мэдэгдэлд ирнэ. Имэйл, мессеж илгээхгүй.')}</p></Field>
 </div></details></Field>
 <Field label={t('Маршрут, хөтөлбөр, заавар')} wide><details className="event-settings"><summary>{t('Маршрут, хөтөлбөр, заавар')}</summary><div className="event-form-stack">
  {(['host','routeUrl','agenda','instructions','faq','sponsors','recap'] as const).map(key=><label className="field" key={key}><span>{{host:t('Зохион байгуулагч'),routeUrl:t('Маршрутын HTTPS холбоос'),agenda:t('Хөтөлбөр'),instructions:t('Бэлтгэл ба аюулгүй байдлын заавар'),faq:t('Түгээмэл асуулт'),sponsors:t('Түнш, ивээн тэтгэгч'),recap:t('Арга хэмжээний тэмдэглэл')}[key]}</span><textarea className="input" rows={key==='host'||key==='routeUrl'?1:3} maxLength={key==='host'?500:key==='routeUrl'?2000:key==='sponsors'?3000:5000} value={o[key]} onChange={e=>put({[key]:e.target.value})}/></label>)}
 </div></details></Field>
 </>;
}
