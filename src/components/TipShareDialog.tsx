import {useState} from 'react';
import {TipShareIcon} from './TipShareIcon';
import {RaceDialog} from './races/RaceDialog';
import {BRAND_ASSETS} from '../lib/brand';
import {useLanguage} from '../lib/i18n';
import {tipShareLinks, tipShareUrl} from '../lib/tip-sharing';
import {TIP_CATEGORIES,type RunTip} from '../content/first-run';

export function TipShareDialog({tip, number, onClose}:{tip:RunTip;number:number;onClose:()=>void}) {
  const {lang,t}=useLanguage();
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const copy=tip.copy[lang],url=tipShareUrl(window.location.origin,tip.id,lang);
  const text=copy.sentences[0],links=tipShareLinks(copy.title,text,url);
  const copyLink=async()=>{
    try{await navigator.clipboard.writeText(url);setNotice(t('Холбоос хуулагдлаа.'));return true;}
    catch{setNotice(t('Доорх холбоосыг сонгоод хуулна уу.'));return false;}
  };
  const messenger=async()=>{
    // Reserve a window while the click still has browser activation.
    const target=window.open('about:blank','_blank');
    if(target)target.opener=null;
    if(await copyLink()){
      if(target)target.location.href='https://www.messenger.com/';
      else setNotice(t('Холбоос хуулагдлаа. Messenger-ээ нээгээд буулгана уу.'));
    }else target?.close();
  };
  const nativeShare=async()=>{
    setBusy(true);
    try{await navigator.share({title:copy.title,text,url});}
    catch(error){if(!(error instanceof DOMException&&error.name==='AbortError'))setNotice(t('Хуваалцаж чадсангүй. Холбоосыг хуулж болно.'));}
    finally{setBusy(false);}
  };
  return <RaceDialog label={t('Зөвлөгөө хуваалцах')} onClose={onClose}>
    <div className="tip-share-preview">
      <div className="tip-share-mark"><img src={BRAND_ASSETS.symbol} alt=""/><span>{String(number).padStart(2,'0')}</span></div>
      <div><p className="label">{t(TIP_CATEGORIES.find(c=>c.id===tip.category)!.label)}</p><h3>{copy.title}</h3><p className="muted">{t('7k клүб')}</p></div>
    </div>
    <div className="tip-share-actions">
      <button type="button" onClick={()=>void copyLink()}><TipShareIcon kind="copy"/>{t('Холбоос хуулах')}</button>
      <a href={links.email}><TipShareIcon kind="email"/>{t('Имэйл')}</a>
      <a href={links.sms}><TipShareIcon kind="sms"/>SMS</a>
      <a href={links.whatsapp} target="_blank" rel="noopener noreferrer"><TipShareIcon kind="whatsapp"/>WhatsApp</a>
      <a href={links.facebook} target="_blank" rel="noopener noreferrer"><TipShareIcon kind="facebook"/>Facebook</a>
      <button type="button" onClick={()=>void messenger()}><TipShareIcon kind="messenger"/><span>Messenger<small>{t('Хуулаад нээх')}</small></span></button>
      <a href={links.x} target="_blank" rel="noopener noreferrer"><TipShareIcon kind="x"/>X / Twitter</a>
      {typeof navigator.share==='function'&&<button type="button" disabled={busy} onClick={()=>void nativeShare()}><TipShareIcon kind="more"/>{t('Бусад апп')}</button>}
    </div>
    <label className="tip-share-link"><span>{t('Зөвлөгөөний холбоос')}</span><input readOnly value={url} onFocus={e=>e.currentTarget.select()}/></label>
    <p className="tip-share-notice" role="status">{notice}</p>
  </RaceDialog>;
}
