import {useLanguage as useSiteLanguage, translate as uiText} from "../../lib/i18n";
import {Select} from '../ui';
import {useRaceLanguage} from '../../lib/races/i18n';
export function DateField({value,onChange,optional=false,fromYear}:{value:string;onChange:(v:string)=>void;optional?:boolean;fromYear?:number}){
  useSiteLanguage();
 const {t,lang}=useRaceLanguage();const [y,m,d]=(value||new Date().toISOString().slice(0,10)).split('-').map(Number);
 const emit=(ny:number,nm:number,nd:number)=>onChange(`${ny}-${String(nm).padStart(2,'0')}-${String(Math.min(nd,new Date(Date.UTC(ny,nm,0)).getUTCDate())).padStart(2,'0')}`);
 const years=fromYear?Array.from({length:new Date().getFullYear()-fromYear+1},(_,i)=>fromYear+i):Array.from({length:7},(_,i)=>new Date().getFullYear()-2+i);
 return <div className="rc-date-field"><Select label={t('year')} value={value?y:null} placeholder={t('year')} options={[...new Set([y,...years])].sort().map(v=>({value:v,label:String(v)}))} onChange={v=>emit(v,m,d)}/><Select label={t('month')} value={value?m:null} placeholder={t('month')} options={Array.from({length:12},(_,i)=>({value:i+1,label:lang==='en'?new Intl.DateTimeFormat('en',{month:'short',timeZone:'UTC'}).format(new Date(Date.UTC(2026,i,1))):uiText("{0}-р сар", i+1)}))} onChange={v=>emit(y,v,d)}/><Select label={t('day')} value={value?d:null} placeholder={t('day')} options={Array.from({length:new Date(Date.UTC(y,m,0)).getUTCDate()},(_,i)=>({value:i+1,label:String(i+1)}))} onChange={v=>emit(y,m,v)}/>{optional&&value&&<button type="button" className="rc-button" onClick={()=>onChange('')}>{t('clear')}</button>}</div>;
}
