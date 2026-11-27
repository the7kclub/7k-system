import {useLanguage as useSiteLanguage, translate as uiText} from "../lib/i18n";
import {z} from 'zod';
import {useState,useEffect,type FormEvent} from 'react';
import {Link,createFileRoute} from '@tanstack/react-router';
import {useQuery,useMutation,useQueryClient} from '@tanstack/react-query';
import {useAuth} from '../lib/auth';
import {raceMfaState,enrollRaceMfa,verifyRaceMfa,raceAdministration,reviewRace,reviewRaceOrganizer} from '../server/races';
import {useRaceLanguage,type RaceLabel} from '../lib/races/i18n';
import {RaceDialog} from '../components/races/RaceDialog';
import {RaceForm} from '../components/races/RaceForm';
import {toast,toastError} from '../components/ui';
export const Route=createFileRoute('/races/admin')({validateSearch:z.object({tab:z.enum(['submissions','organizers','audit','races']).optional().catch(undefined),edit:z.string().regex(/^(new|[1-9]\d*)$/).optional().catch(undefined)}),component:RaceAdmin});
function RaceAdmin(){
  useSiteLanguage();const {user,loading}=useAuth(),{t}=useRaceLanguage(),cache=useQueryClient(),[password,setPassword]=useState(''),[code,setCode]=useState(''),[qr,setQr]=useState(''),[error,setError]=useState('');const mfa=useQuery({queryKey:['race-mfa'],queryFn:()=>raceMfaState(),enabled:user?.role==='admin',refetchInterval:15000,staleTime:0});
 useEffect(()=>{if(!mfa.data?.verified||!mfa.data.expiresAt)return;const timer=setTimeout(()=>{cache.removeQueries({queryKey:['race-private']});void mfa.refetch();},Math.max(0,mfa.data.expiresAt-Date.now()));return()=>clearTimeout(timer);},[mfa.data?.verified,mfa.data?.expiresAt]);
 useEffect(()=>()=>{cache.removeQueries({queryKey:['race-private']});cache.removeQueries({queryKey:['race-mfa']});},[cache]);
 const enroll=useMutation({mutationFn:()=>enrollRaceMfa({data:{password}}),onSuccess:r=>{setQr(r.qr);setPassword('');},onError:toastError});
 const verify=useMutation({mutationFn:()=>verifyRaceMfa({data:{code}}),onSuccess:()=>{setQr('');setCode('');setError('');void cache.invalidateQueries({queryKey:['race-mfa']});},onError:e=>setError(e instanceof Error?e.message:t('error'))});
 if(loading)return <p>{t('loading')}</p>;
 if(!user)return <div className="empty"><p>{t('needLogin')}</p><Link className="rc-button" to="/login" search={{next:'/races/admin'}}>{t('login')}</Link></div>;
 if(user.role!=='admin')return <p role="alert">{uiText("Эрх хүрэхгүй / Administrator required.")}</p>;
 if(mfa.isPending)return <p>{t('loading')}</p>;
 if(mfa.data?.verified)return <Administration/>;
 return <section className="rc-mfa"><div className="rc-row"><h1>{t('authenticator')}</h1></div><p>{t('fresh')}</p>{mfa.isError?<p role="alert">{t('error')} <button className="rc-button" onClick={()=>void mfa.refetch()}>{t('retry')}</button></p>:mfa.data&&!mfa.data.configured?<p role="alert">{uiText("Админы баталгаажуулалтын тохиргоо шаардлагатай / Admin verification is not configured.")}</p>:<>
 {!mfa.data?.enrolled&&!qr&&<form onSubmit={e=>{e.preventDefault();enroll.mutate();}}><label className="rc-field"><span>{t('password')}</span><input className="input" type="password" value={password} onChange={e=>setPassword(e.target.value)} autoComplete="current-password" required/></label><button className="rc-button" disabled={enroll.isPending}>{t('setup')}</button></form>}
 {qr&&<><p>{t('scan')}</p><img className="rc-qr" src={qr} alt={t('authenticator')}/></>}
 {(qr||mfa.data?.enrolled)&&<form onSubmit={e=>{e.preventDefault();verify.mutate();}}><label className="rc-field"><span>{t('code')}</span><input className="input" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={code} onChange={e=>setCode(e.target.value)} autoComplete="one-time-code" required/></label><button className="rc-button rc-primary" disabled={verify.isPending}>{t('verify')}</button></form>}
 {error&&<p className="error" role="alert">{uiText(error)}</p>}
 </>}</section>;
}
function Administration(){
  useSiteLanguage();
 const {t}=useRaceLanguage(),{tab='submissions',edit}=Route.useSearch(),navigate=Route.useNavigate(),cache=useQueryClient(),[notes,setNotes]=useState<Record<number,string>>({});
 const q=useQuery({queryKey:['race-private'],queryFn:()=>raceAdministration(),refetchInterval:15000,retry:false,staleTime:0});
 const refresh=()=>{for(const key of [['race-private'],['native-races'],['races'],['race-workspace'],['race-organizers-public']])void cache.invalidateQueries({queryKey:key});};
 const reviewed=useMutation({mutationFn:(d:{id:number;approve:boolean})=>reviewRace({data:{...d,note:notes[d.id]??''}}),onSuccess:()=>{toast(t('success'));refresh();},onError:e=>{toastError(e);void cache.invalidateQueries({queryKey:['race-mfa']});cache.removeQueries({queryKey:['race-private']});}});
 const org=useMutation({mutationFn:(d:{id:number;verify:boolean})=>reviewRaceOrganizer({data:{...d,note:notes[-d.id]??''}}),onSuccess:()=>{toast(t('success'));refresh();},onError:e=>{toastError(e);void cache.invalidateQueries({queryKey:['race-mfa']});}});
 if(q.isError)return <p role="alert">{t('fresh')} <button className="rc-button" onClick={()=>void cache.invalidateQueries({queryKey:['race-mfa']})}>{t('verify')}</button></p>;
 if(q.isPending)return <p>{t('loading')}</p>;
 return <section><div className="rc-row rc-section-head"><h1>{t('admin')}</h1></div><nav className="rc-row" aria-label={t('admin')}>{(['submissions','organizers','races','audit'] as const).map(value=><Link className="rc-button" to="/races/admin" search={{tab:value==='submissions'?undefined:value}} activeOptions={{exact:true}} key={value} aria-current={tab===value?'page':undefined}>{t(value==='submissions'?'suggestions':value==='organizers'?'applications':value==='races'?'approvedData':'audit')}</Link>)}</nav>
 {tab==='submissions'&&q.data.submissions.map(s=><article className="rc-review-row" key={s.id}><h2>{s.payload.nameMn}</h2><p>{s.payload.date} · {t(s.status as RaceLabel)}</p><details><summary>{t('details')}</summary><dl className="rc-facts">{Object.entries(s.payload).filter(([,v])=>v!==null&&v!=='').map(([k,v])=><div key={k}><dt>{t(({priceInfo:'price',elevationGainM:'elevation',courseMapUrl:'course',regDeadline:'deadline'} as Record<string,string>)[k] as RaceLabel||k as RaceLabel)}</dt><dd>{Array.isArray(v)?v.join(', '):String(v)}</dd></div>)}</dl></details>{['pending','needs_changes'].includes(s.status)&&<><label className="rc-field"><span>{t('note')}</span><textarea className="input" value={notes[s.id]??''} onChange={e=>setNotes(p=>({...p,[s.id]:e.target.value}))}/></label><div className="rc-row"><button className="rc-button rc-primary" disabled={reviewed.isPending} onClick={()=>reviewed.mutate({id:s.id,approve:true})}>{t('approve')}</button><button className="rc-button" disabled={reviewed.isPending} onClick={()=>reviewed.mutate({id:s.id,approve:false})}>{t('requestChanges')}</button></div></>}</article>)}
 {tab==='organizers'&&q.data.organizers.map(o=><article className="rc-review-row" key={o.id}><h2>{o.org_name}</h2><p>{t(o.status as RaceLabel)}</p><dl className="rc-facts">{Object.entries(o.details).filter(([,v])=>v).map(([k,v])=><div key={k}><dt>{t(k as RaceLabel)}</dt><dd>{String(v)}</dd></div>)}</dl><label className="rc-field"><span>{t('note')}</span><textarea className="input" value={notes[-o.id]??''} onChange={e=>setNotes(p=>({...p,[-o.id]:e.target.value}))}/></label><div className="rc-row"><button className="rc-button" disabled={org.isPending} onClick={()=>org.mutate({id:o.id,verify:true})}>{t('verifyOrg')}</button><button className="rc-button" disabled={org.isPending} onClick={()=>org.mutate({id:o.id,verify:false})}>{t('reject')}</button></div></article>)}
 {tab==='races'&&<Link className="rc-button" to="/races/admin" search={{tab:'races',edit:'new'}}>{t('add')}</Link>}
 {edit&&<RaceDialog label={t('edit')} onClose={()=>void navigate({search:{tab:'races'}})}><RaceForm adminMode initial={edit==='new'?undefined:q.data.races.find(r=>String(r.id)===edit)} raceId={edit==='new'?undefined:Number(edit)} onDone={()=>{refresh();void navigate({search:{tab:'races'}});}}/></RaceDialog>}
 {tab==='races'&&q.data.races.map(r=><article className="rc-work-row" key={r.id}><h2>{r.nameMn}</h2><p>{r.date} · {t((r.reviewStatus??'published') as RaceLabel)}</p><Link className="rc-button" to="/calendar" search={{year:Number(r.date.slice(0,4)),month:Number(r.date.slice(5,7)),race:r.id}}>{t('details')}</Link><Link className="rc-button" to="/races/admin" search={{tab:'races',edit:String(r.id)}}>{t('edit')}</Link></article>)}
 {tab==='audit'&&q.data.audit.map(a=><article className="rc-audit-row" key={a.id}><time>{new Date(a.created_at).toLocaleString()}</time><span>{a.action}</span><span>{a.target}</span></article>)}
 </section>;
}
