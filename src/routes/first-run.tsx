import {useEffect,useRef} from 'react';
import {Link,createFileRoute,useRouter} from '@tanstack/react-router';
import {z} from 'zod';
import {FIRST_RUN_TIPS,TIP_IDS,TIP_CATEGORIES,TIP_CATEGORY_IDS,type TipId} from '../content/first-run';
import {setLanguage,useLanguage} from '../lib/i18n';
import {useTipVoice} from '../lib/use-tip-voice';
import {TipShareDialog} from '../components/TipShareDialog';
import {TipVoiceOrb} from '../components/TipVoiceOrb';

export const Route=createFileRoute('/first-run')({
  validateSearch:z.object({
    tip:z.enum(TIP_IDS).optional().catch(undefined),
    category:z.enum(TIP_CATEGORY_IDS).optional().catch(undefined),
    share:z.enum(TIP_IDS).optional().catch(undefined),
    lang:z.enum(['mn','en']).optional().catch(undefined),
  }),
  component:FirstRun,
});
function FirstRun(){
  const {lang,t}=useLanguage(),search=Route.useSearch(),navigate=Route.useNavigate(),router=useRouter();
  // A shared tip always determines its own category, including older links.
  const linked=FIRST_RUN_TIPS.find(tip=>tip.id===(search.share??search.tip));
  const category=TIP_CATEGORIES.find(c=>c.id===(linked?.category??search.category))??TIP_CATEGORIES[0];
  const tips=FIRST_RUN_TIPS.filter(tip=>tip.category===category.id);
  const tip=linked??tips[0],index=tips.indexOf(tip),copy=tip.copy[lang];
  const categoryIndex=TIP_CATEGORIES.indexOf(category),last=index===tips.length-1;
  const voice=useTipVoice(lang,FIRST_RUN_TIPS);
  const active=voice.playback.id===tip.id,playing=active&&voice.playback.status==='playing';
  const opened=useRef(false),focusTip=useRef(false),heading=useRef<HTMLHeadingElement>(null),body=useRef<HTMLDivElement>(null);
  useEffect(()=>{if(search.lang)setLanguage(search.lang);},[search.lang]);
  useEffect(()=>{if(!search.share)opened.current=false;},[search.share]);
  useEffect(()=>{
    voice.stop();
    if(focusTip.current){focusTip.current=false;body.current?.scrollTo({top:0});window.scrollTo({top:0});heading.current?.focus({preventScroll:true});}
  },[tip.id]);
  const selectTip=(id:TipId)=>{
    voice.stop();focusTip.current=true;
    const selected=FIRST_RUN_TIPS.find(tip=>tip.id===id)!;
    void navigate({search:{...search,category:selected.category,tip:id,share:undefined},resetScroll:false});
  };
  const openShare=()=>{
    opened.current=true;
    void navigate({search:{...search,category:category.id,tip:tip.id,share:tip.id,lang},resetScroll:false});
  };
  const closeShare=()=>{
    if(opened.current){opened.current=false;router.history.back();}
    else void navigate({search:({...search,tip:tip.id,category:category.id,share:undefined}),replace:true,resetScroll:false});
  };
  const nextCategory=TIP_CATEGORIES[categoryIndex+1];
  const previousTip=tips[index-1]??(categoryIndex>0?FIRST_RUN_TIPS.filter(tip=>tip.category===TIP_CATEGORIES[categoryIndex-1].id).at(-1):undefined);
  const nextTip=tips[index+1]??(nextCategory?FIRST_RUN_TIPS.find(tip=>tip.category===nextCategory.id):undefined);
  const listenLabel=playing?t('Түр зогсоох'):active?t('Үргэлжлүүлэх'):voice.loading?t('Дууг бэлдэж байна…'):voice.isSample(tip)?t('Англи дуут жишээ'):t('Сонсох');
  return <main className="page first-run">
    <header className="first-run-header"><div><h1>{t('Гүйлтийн зөвлөгөө')}</h1></div><Link className="link" to="/events" search={{view:'upcoming'}}>{t('Хамт гүйх →')}</Link></header>
    <nav className="tip-categories" aria-label={t('Зөвлөгөөний ангилал')}>
      {TIP_CATEGORIES.map(c=>{
        const group=FIRST_RUN_TIPS.filter(tip=>tip.category===c.id),selected=c.id===category.id;
        return <button type="button" key={c.id} className="tip-category" aria-current={selected?'step':undefined} onClick={()=>selectTip(group[0].id)}>
          <span className="tip-category-name"><span>{t(c.label)}</span><small>{selected?`${index+1} / ${group.length}`:group.length}</small></span>
          <span className="tip-category-bars" aria-hidden="true">{group.map((item,i)=><span key={item.id} data-passed={selected&&i<index||undefined} data-current={selected&&i===index||undefined}/>)}</span>
        </button>;
      })}
    </nav>
    <article className="tip-stage" aria-labelledby="tip-title">
      <div className="tip-stage-top"><p className="tip-position" aria-live="polite" aria-atomic="true">{t('Зөвлөгөө {0} / {1}',String(index+1).padStart(2,'0'),String(tips.length).padStart(2,'0'))}</p><button type="button" className="tip-share-trigger" aria-label={`${t('Хуваалцах')} · ${copy.title}`} onClick={openShare}><ShareIcon/>{t('Хуваалцах')}</button></div>
      <h2 className="tip-heading" id="tip-title" ref={heading} tabIndex={-1}>{copy.title}</h2>
      <div className="tip-stage-body" ref={body}>
        <div className="tip-narrator">
          <TipVoiceOrb playing={playing} pulse={voice.pulse}/>
          <p className="tip-voice-status" aria-live="polite">{playing?t('Уншиж байна'):active?t('Түр зогссон'):''}</p>
          <div className="tip-audio-controls">
            <button type="button" className="btn btn-quiet" disabled={voice.loading||!voice.canListen(tip)} aria-describedby={voice.ready&&!voice.canListen(tip)?'tip-voice-note':undefined} aria-label={`${listenLabel} · ${copy.title}`} onClick={()=>voice.listen(tip)}><span aria-hidden="true">{playing?'Ⅱ':'▷'}</span>{listenLabel}</button>
            {active&&<button type="button" className="btn btn-quiet" onClick={voice.stop}>{t('Зогсоох')}</button>}
          </div>
        </div>
        <div className="tip-script" key={tip.id} tabIndex={0} role="region" aria-labelledby="tip-title">
          {voice.isSample(tip)&&lang==='mn'&&<p className="tip-sample-note muted">{t('Энэ дуут жишээ зөвлөгөөг англиар уншина.')}</p>}
          <div className="run-tip-copy">{copy.sentences.map((sentence,i)=><p key={i} data-speaking={active&&voice.playback.sentence===i||undefined}>{sentence}</p>)}</div>
          {voice.ready&&!voice.canListen(tip)&&<p className="tip-voice-note muted" id="tip-voice-note">{t('Таны төхөөрөмж энэ хэлээр унших хоолой дэмжихгүй байна. Зөвлөгөөг уншиж үргэлжлүүлээрэй.')}</p>}
          {voice.error&&<p className="tip-voice-note" role="status">{t('Дууг тоглуулж чадсангүй. Дахин оролдоно уу.')}</p>}
        </div>
      </div>
      <footer className="tip-step-footer">
        {last&&<p className="tip-category-end">{t('Энэ ангиллын сүүлийн зөвлөгөө.')}{nextCategory&&<> {t('Дараа нь: {0}',t(nextCategory.label))}</>}</p>}
        <div className="tip-step-nav" aria-label={t('Зөвлөгөө солих')}>
          <button type="button" className="btn btn-quiet" disabled={!previousTip} onClick={()=>previousTip&&selectTip(previousTip.id)}><span aria-hidden="true">←</span>{t('Өмнөх')}</button>
          {nextTip?<button type="button" className="btn" onClick={()=>selectTip(nextTip.id)}>{last?t('Дараах ангилал'):t('Дараах')}<span aria-hidden="true">→</span></button>:<button type="button" className="btn" onClick={()=>selectTip(FIRST_RUN_TIPS[0].id)}>{t('Эхнээс нь')}<span aria-hidden="true">↺</span></button>}
        </div>
      </footer>
    </article>
    {search.share&&<TipShareDialog key={tip.id} tip={tip} number={index+1} onClose={closeShare}/>}
  </main>;
}
function ShareIcon(){return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m9 10 6-4M9 14l6 4"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/></svg>;}
