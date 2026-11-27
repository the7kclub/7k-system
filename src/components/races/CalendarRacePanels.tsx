import {useLanguage as useSiteLanguage, translate as uiText} from "../../lib/i18n";
import type {NativeRace} from '../../lib/races/model';
import {safeWebUrl} from '../../lib/races/model';
import {useRaceLanguage} from '../../lib/races/i18n';
import {downloadIcs,googleCalendarUrl,raceName,raceLocation} from '../../lib/races/ics';
import {RaceDialog} from './RaceDialog';
export function CalendarRacePanels({races,saved,save,compareIds,compare,selected,approximate,onClear,onClose}: {
 races:NativeRace[]; saved:number[]; save:(id:number)=>void; compareIds:number[]; compare:(id:number)=>void;
 selected?:NativeRace; approximate?:boolean; onClear:()=>void; onClose:()=>void;
}) {
  useSiteLanguage();
 const {t,lang}=useRaceLanguage();
 const compared=compareIds.map(id=>races.find(r=>r.id===id)).filter((r):r is NativeRace=>!!r);
 const action=(r:NativeRace)=><CalendarRaceActions race={r} saved={saved} save={save} compareIds={compareIds} compare={compare}/>;
 return <>
  {compareIds.length>0&&<section className="rc-comparison" aria-label={t('compare')}><div className="rc-row"><h2>{t('compare')}</h2><p>{t('compareHint')}</p><button className="rc-button" onClick={()=>onClear()}>{t('clear')}</button></div>{compared.length>=2&&<div className="rc-compare-scroll"><div role="table" aria-label={t('compare')} className="rc-compare-table" style={{'--rc-compare-count':compared.length} as React.CSSProperties}><div role="row" className="rc-compare-row"><span role="columnheader">{t('nameMn')}</span>{compared.map(r=><div role="columnheader" key={r.id}><b>{raceName(r,lang)}</b><button className="rc-icon" aria-label={`${t('remove')} ${raceName(r,lang)}`} onClick={()=>compare(r.id)}>✕</button></div>)}</div>{(['date','distances','elevation','price','deadline','category','status','course'] as const).map(k=><div className="rc-compare-row" role="row" key={k}><span role="rowheader">{t(k)}</span>{compared.map(r=><span role="cell" key={r.id}>{k==='course'?safeWebUrl(r.courseMapUrl)?<a href={safeWebUrl(r.courseMapUrl)} target="_blank" rel="noopener noreferrer">{t('course')} ↗</a>:t('unknown'):k==='date'?(r.dateApprox?`${r.date.slice(0,7)} · ${t('unknown')}`:r.date):k==='distances'?r.distances.join(' · ')||t('unknown'):k==='elevation'?r.elevationGainM??t('unknown'):k==='price'?r.priceInfo||t('unknown'):k==='deadline'?r.regDeadline||t('unknown'):t(r[k])}</span>)}</div>)}</div></div>}</section>}
  {selected&&<RaceDialog label={t('details')} onClose={onClose}><time dateTime={approximate?undefined:selected.date}>{approximate?uiText("{0} · Өдөр нь тодроогүй", selected.date.slice(0,7)):selected.date}</time><h3 className="rc-detail-name">{raceName(selected,lang)}</h3><p>{raceLocation(selected,lang)}</p><p className="muted">{lang==='en'?(selected.organizerEn||selected.organizerMn):selected.organizerMn}</p>{selected.isDemo&&<p className="demo">{t('demo')}</p>}<dl className="rc-facts">{[[t('category'),t(selected.category)],[t('distances'),selected.distances.join(' · ')],[t('status'),t(selected.status)],[t('elevation'),selected.elevationGainM==null?'':uiText("{0} м", selected.elevationGainM)],[t('price'),selected.priceInfo],[t('deadline'),selected.regDeadline]].filter(([,v])=>!!v).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl><p className="rc-description">{lang==='en'?(selected.descriptionEn||selected.descriptionMn):selected.descriptionMn}</p>{safeWebUrl(selected.courseMapUrl)&&<p><a className="rc-text-link" href={safeWebUrl(selected.courseMapUrl)} target="_blank" rel="noopener noreferrer">{t('course')} ↗</a></p>}{action(selected)}{!approximate&&<div className="rc-row"><button className="rc-button" onClick={()=>downloadIcs([selected],lang)}>{t('ics')}</button><a className="rc-button" href={googleCalendarUrl(selected,lang)} target="_blank" rel="noopener noreferrer">{t('google')} ↗</a></div>}</RaceDialog>}
 </>;
}

export function CalendarRaceActions({race:r,saved,save,compareIds,compare}:{race:NativeRace;saved:number[];save:(id:number)=>void;compareIds:number[];compare:(id:number)=>void}) {
  useSiteLanguage();
 const {t}=useRaceLanguage();
 return  <div className="rc-actions"><button className="rc-button" type="button" aria-pressed={saved.includes(r.id)} onClick={()=>save(r.id)}>{t(saved.includes(r.id)?'saved':'save')}</button><button className="rc-button" type="button" aria-pressed={compareIds.includes(r.id)} disabled={!compareIds.includes(r.id)&&compareIds.length>=4} onClick={()=>compare(r.id)}>{t('compare')}</button>{safeWebUrl(r.registerUrl)&&<a className="rc-button rc-primary" href={safeWebUrl(r.registerUrl)} target="_blank" rel="noopener noreferrer">{t('register')} ↗</a>}</div>;
 }
