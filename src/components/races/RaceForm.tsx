import {useLanguage as useSiteLanguage, translate as uiText} from "../../lib/i18n";
import {useState,type FormEvent} from 'react';
import {useMutation,useQueryClient} from '@tanstack/react-query';
import {Select,toast,toastError} from '../ui';
import {contributeRace,adminSaveNativeRace} from '../../server/races';
import {categories,statuses,emptyRace,raceSchema,type RaceDraft} from '../../lib/races/model';
import {useRaceLanguage,type RaceLabel} from '../../lib/races/i18n';
import {DateField} from './DateField';
export function RaceForm({initial=emptyRace,raceId,submissionId,adminMode=false,organizer=false,onDone}:{initial?:RaceDraft;raceId?:number;submissionId?:number;adminMode?:boolean;organizer?:boolean;onDone?:()=>void}){
  useSiteLanguage();
 const {t}=useRaceLanguage(),cache=useQueryClient();const [form,set]=useState<RaceDraft>(initial),[key]=useState(()=>crypto.randomUUID()),[error,setError]=useState(''),[distanceText,setDistanceText]=useState(initial.distances.join(', '));
 const field=<K extends keyof RaceDraft>(k:K,v:RaceDraft[K])=>set(p=>({...p,[k]:v}));
 const save=useMutation({mutationFn:async(draft:boolean)=>{if(adminMode)await adminSaveNativeRace({data:{payload:form,id:raceId}});else await contributeRace({data:{payload:form,key,raceId,draft,submissionId}});return {ok:true};},onSuccess:()=>{toast(t('success'));void cache.invalidateQueries({queryKey:['race-workspace']});onDone?.();},onError:toastError});
 function send(e:FormEvent,draft=false){e.preventDefault();const parsed=raceSchema.safeParse(form);if(!parsed.success){setError(t('validation')+' '+parsed.error.issues.map(i=>t(i.path[0] as RaceLabel)||String(i.path[0])).join(' · '));return;}setError('');save.mutate(draft);}
 return <form className="rc-form" onSubmit={send}>
  {(['nameMn','nameEn'] as const).map(k=><label className="rc-field" key={k}><span>{t(k)}</span><input className="input" required={k==='nameMn'} maxLength={200} value={form[k]} onChange={e=>field(k,e.target.value)}/></label>)}
  <div className="rc-field rc-wide"><span>{t('date')}</span><DateField value={form.date} onChange={v=>field('date',v)}/></div>
  <div className="rc-field"><span>{t('category')}</span><Select label={t('category')} value={form.category} options={categories.map(value=>({value,label:t(value)}))} onChange={v=>field('category',v)}/></div>
  <div className="rc-field"><span>{t('status')}</span><Select label={t('status')} value={form.status} options={statuses.map(value=>({value,label:t(value)}))} onChange={v=>field('status',v)}/></div>
  <label className="rc-field rc-wide"><span>{t('distances')}</span><input className="input" value={distanceText} placeholder="5K, 10K, 21K" onChange={e=>{setDistanceText(e.target.value);field('distances',e.target.value.split(',').map(s=>s.trim()).filter(Boolean));}}/></label>
  {(['locationMn','locationEn','organizerMn','organizerEn','priceInfo','registerUrl','courseMapUrl'] as const).map(k=><label className="rc-field" key={k}><span>{t(k==='priceInfo'?'price':k==='courseMapUrl'?'course':k)}</span><input className="input" value={form[k]} onChange={e=>field(k,e.target.value)} maxLength={k.endsWith('Url')?2000:500}/></label>)}
  <label className="rc-field"><span>{t('elevation')}</span><input className="input" inputMode="numeric" value={form.elevationGainM??''} onChange={e=>field('elevationGainM',e.target.value===''?null:Number(e.target.value))}/></label>
  <div className="rc-field rc-wide"><span>{t('deadline')}</span><DateField optional value={form.regDeadline??''} onChange={v=>field('regDeadline',v||null)}/></div>
  {(['descriptionMn','descriptionEn'] as const).map(k=><label className="rc-field rc-wide" key={k}><span>{t(k)}</span><textarea className="input" rows={4} maxLength={10000} value={form[k]} onChange={e=>field(k,e.target.value)}/></label>)}
  {error&&<p className="error rc-wide" role="alert">{uiText(error)}</p>}
  <div className="rc-row rc-wide"><button className="rc-button rc-primary" disabled={save.isPending} type="submit">{t('submit')}</button>{organizer&&<button className="rc-button" disabled={save.isPending} type="button" onClick={e=>send(e,true)}>{t('draftSave')}</button>}</div>
 </form>;
}
