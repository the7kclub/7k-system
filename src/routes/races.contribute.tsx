import {useLanguage as useSiteLanguage, translate as uiText} from "../lib/i18n";
import {z} from 'zod';
import {useState,type FormEvent} from 'react';
import {Link,createFileRoute} from '@tanstack/react-router';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {useAuth} from '../lib/auth';
import {applyOrganizer,raceWorkspace} from '../server/races';
import {organizerSchema,type RaceDraft} from '../lib/races/model';
import {useRaceLanguage} from '../lib/races/i18n';
import {RaceForm} from '../components/races/RaceForm';
import {toast,toastError} from '../components/ui';
export const Route=createFileRoute('/races/contribute')({validateSearch:z.object({type:z.enum(['member','organizer']).optional().catch(undefined),step:z.coerce.number().int().min(0).max(8).optional().catch(undefined),edit:z.coerce.number().int().positive().optional().catch(undefined),submission:z.coerce.number().int().positive().optional().catch(undefined)}),component:Contribute});
const fields=['orgName','logoUrl','contactPerson','email','phone','website','proof','previousEventUrl'] as const;
function Contribute(){
  useSiteLanguage();
 const {t}=useRaceLanguage(),{user,loading}=useAuth(),s=Route.useSearch(),nav=Route.useNavigate(),cache=useQueryClient();const step=s.step??0;
 const [answers,setAnswers]=useState({orgName:'',logoUrl:'',contactPerson:'',email:'',phone:'',website:'',proof:'',previousEventUrl:''}),[error,setError]=useState('');
 const ws=useQuery({queryKey:['race-workspace'],queryFn:()=>raceWorkspace(),enabled:!!user});
 const apply=useMutation({mutationFn:()=>applyOrganizer({data:answers}),onSuccess:()=>{toast(t('success'));void cache.invalidateQueries({queryKey:['race-workspace']});void nav({to:'/races/workspace'});},onError:toastError});
 const to=(type:'member'|'organizer'|undefined)=>void nav({search:{type},resetScroll:false});
 if(!s.type)return <section className="rc-fork"><h1>{t('areOrganizer')}</h1><div className="rc-row"><button className="rc-button rc-primary" onClick={()=>to('organizer')}>{t('yes')}</button><button className="rc-button" onClick={()=>to('member')}>{t('no')}</button></div></section>;
 if(loading)return <p className="empty">{t('loading')}</p>;
 if(!user)return <section className="rc-login-invite"><h1>{t('needLogin')}</h1><div className="rc-row"><Link className="rc-button rc-primary" to="/login" search={{next:`/races/contribute?type=${s.type}`}}>{t('login')}</Link><Link className="rc-button" to="/login" search={{mode:'register',next:`/races/contribute?type=${s.type}`}}>{t('join')}</Link><button className="rc-button" onClick={()=>to(undefined)}>{t('back')}</button></div></section>;
 if(ws.isPending)return <p className="empty">{t('loading')}</p>;
 if(ws.isError)return <div className="empty"><p role="alert">{t('error')}</p><button className="rc-button" onClick={()=>void ws.refetch()}>{t('retry')}</button></div>;
 const verified=ws.data.organizer?.status==='verified';
 if(s.type==='member'||verified){const ownSubmission=s.submission?ws.data.submissions.find(r=>r.id===s.submission):undefined;const initial=ownSubmission?.payload??(s.edit?ws.data.owned.find(r=>r.id===s.edit):undefined);if(s.edit&&!initial)return <p>{t('error')}</p>;return <section><div className="rc-row rc-section-head"><h1>{t('add')}</h1><button className="rc-button" onClick={()=>to(undefined)}>{t('back')}</button></div><RaceForm key={s.submission??s.edit??'new'} submissionId={ownSubmission?.id} organizer={verified&&s.type==='organizer'} raceId={ownSubmission?.race_id??(s.edit?ws.data.owned.find(r=>r.id===s.edit)?.id:undefined)} initial={initial as RaceDraft|undefined} onDone={()=>void nav({to:'/races/workspace'})}/></section>;}
 if(ws.data.organizer?.status==='pending')return <section><h1>{t('pending')}</h1><Link className="rc-button" to="/races/workspace">{t('workspace')}</Link></section>;
 const current=fields[step];
 const advance=(e:FormEvent)=>{e.preventDefault();setError('');if(step<8){const value=answers[current];if(!['logoUrl','previousEventUrl'].includes(current)&&!value.trim()){setError(t('validation'));return;}void nav({search:{...s,step:step+1},resetScroll:false});}else{const r=organizerSchema.safeParse(answers);if(!r.success){setError(t('validation')+' '+r.error.issues.map(i=>t(i.path[0] as typeof fields[number])).join(' · '));return;}apply.mutate();}};
 return <section className="rc-wizard"><div className="rc-row"><p className="label">{t('apply')} · {step+1}/9</p></div><form onSubmit={advance}>
  {step<8?<label className="rc-field"><h1>{t(current)}</h1>{current==='proof'?<textarea className="input" rows={5} maxLength={4000} value={answers[current]} onChange={e=>setAnswers(p=>({...p,[current]:e.target.value}))}/>:<input className="input" type={current==='email'?'email':'text'} autoComplete={current==='email'?'email':current==='phone'?'tel':'off'} value={answers[current]} maxLength={current.endsWith('Url')||current==='website'?2000:320} onChange={e=>setAnswers(p=>({...p,[current]:e.target.value}))}/>}</label>:<><h1>{t('review')}</h1><dl className="rc-facts">{fields.filter(k=>answers[k]).map(k=><div key={k}><dt>{t(k)}</dt><dd>{answers[k]}</dd></div>)}</dl></>}
  {error&&<p className="error" role="alert">{uiText(error)}</p>}
  <div className="rc-row"><button type="button" className="rc-button" onClick={()=>{setError('');if(step===0)to(undefined);else void nav({search:{...s,step:step-1},resetScroll:false});}}>{t('back')}</button><button type="submit" className="rc-button rc-primary" disabled={apply.isPending}>{t(step===8?'submit':'continue')}</button></div>
 </form></section>;
}
