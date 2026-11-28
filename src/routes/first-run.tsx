import {useEffect,useRef} from 'react';
import {Link,createFileRoute,useRouter} from '@tanstack/react-router';
import {z} from 'zod';
import {FIRST_RUN_TIPS,TIP_IDS,type TipId} from '../content/first-run';
import {setLanguage,useLanguage} from '../lib/i18n';
import {useTipVoice} from '../lib/use-tip-voice';
import {TipShareDialog} from '../components/TipShareDialog';

export const Route=createFileRoute('/first-run')({
  validateSearch:z.object({
    tip:z.enum(TIP_IDS).optional().catch(undefined),
    share:z.enum(TIP_IDS).optional().catch(undefined),
    lang:z.enum(['mn','en']).optional().catch(undefined),
  }),
  component:FirstRun,
});
function FirstRun(){
  const {lang,t}=useLanguage(),search=Route.useSearch(),navigate=Route.useNavigate(),router=useRouter();
  const voice=useTipVoice(lang,FIRST_RUN_TIPS);
  const opened=useRef(false);
  useEffect(()=>{if(search.lang)setLanguage(search.lang);},[search.lang]);
  useEffect(()=>{if(!search.share)opened.current=false;},[search.share]);
  useEffect(()=>{
    if(search.tip&&!search.share){
      const frame=requestAnimationFrame(()=>document.getElementById(search.tip!)?.scrollIntoView({block:'center',behavior:'instant'}));
      return()=>cancelAnimationFrame(frame);
    }
  },[search.tip]);
  const openShare=(id:TipId)=>{
    opened.current=true;
    void navigate({search:{...search,tip:id,share:id,lang},resetScroll:false});
  };
  const closeShare=()=>{
    if(opened.current){opened.current=false;router.history.back();}
    else void navigate({search:({...search,share:undefined}),replace:true,resetScroll:false});
  };
  const shared=FIRST_RUN_TIPS.find(tip=>tip.id===search.share);
  return <main className="page first-run">
    <header className="wrap page-head">
      <p className="label">{t('Эхний алхам')}</p>
      <h1>{t('Анхны гүйлт')}</h1>
      <p className="lead">{t('Төгс бэлтгэл хэрэггүй. Өөрийн хэмнэлээр эхлэх таван жижиг зөвлөгөө.')}</p>
      <Link className="link first-run-events" to="/events" search={{view:'upcoming'}}>{t('Хамт гүйх эвент олох →')}</Link>
    </header>
    <div className="wrap">
      <div className="first-run-intro">
        <p>{t('Уншаарай. Сонсоорой. Найздаа хуваалцаарай.')}</p>
        {voice.ready&&!voice.hasAudio&&<p className="muted" id="tip-voice-note">{t('Таны төхөөрөмж энэ хэлээр унших хоолой дэмжихгүй байна. Зөвлөгөөг доороос уншаарай.')}</p>}
        {voice.error&&<p role="status">{t('Дууг тоглуулж чадсангүй. Дахин оролдоно уу.')}</p>}
      </div>
      <div className="first-run-tips">
        {FIRST_RUN_TIPS.map((tip,index)=>{
          const copy=tip.copy[lang],active=voice.playback.id===tip.id,playing=active&&voice.playback.status==='playing';
          return <article id={tip.id} key={tip.id} className="run-tip" data-selected={search.tip===tip.id||undefined} aria-labelledby={`${tip.id}-title`}>
            <div className="run-tip-top"><span className="run-tip-number" aria-hidden="true">{String(index+1).padStart(2,'0')}</span><p className="label">{copy.eyebrow}</p></div>
            <h2 id={`${tip.id}-title`}>{copy.title}</h2>
            <div className="run-tip-copy">{copy.sentences.map((sentence,i)=><p key={i} data-speaking={active&&voice.playback.sentence===i||undefined}>{sentence}</p>)}</div>
            <div className="run-tip-controls">
              <button type="button" className="btn btn-quiet" disabled={!voice.canListen(tip)} aria-describedby={voice.ready&&!voice.hasAudio?'tip-voice-note':undefined} aria-label={`${playing?t('Түр зогсоох'):active?t('Үргэлжлүүлэх'):t('Сонсох')} · ${copy.title}`} onClick={()=>voice.listen(tip)}><span aria-hidden="true">{playing?'Ⅱ':'▷'}</span>{playing?t('Түр зогсоох'):active?t('Үргэлжлүүлэх'):t('Сонсох')}</button>
              {active&&<button type="button" className="btn btn-quiet" onClick={voice.stop}>{t('Зогсоох')}</button>}
              <button type="button" className="btn btn-quiet run-tip-share" aria-label={`${t('Хуваалцах')} · ${copy.title}`} onClick={()=>openShare(tip.id)}><ShareIcon/>{t('Хуваалцах')}</button>
            </div>
          </article>;
        })}
      </div>
      <section className="first-run-next"><div><h2>{t('Хамтдаа эхэлье.')}</h2><p className="muted">{t('Анх удаа ирж байгаагаа хэлээрэй. Бид хамт эхэлнэ.')}</p></div><Link className="btn" to="/events" search={{view:'upcoming'}}>{t('Эвентүүд үзэх →')}</Link></section>
    </div>
    {shared&&<TipShareDialog key={shared.id} tip={shared} number={FIRST_RUN_TIPS.indexOf(shared)+1} onClose={closeShare}/>}
  </main>;
}
function ShareIcon(){return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m9 10 6-4M9 14l6 4"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/></svg>;}
