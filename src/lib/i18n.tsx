import {useEffect, useSyncExternalStore, type ReactNode} from 'react';
import {AnimatedSegments} from '../components/AnimatedSegments';
import {messages} from './translations';
export type Language = 'mn' | 'en';
const readLanguage = ():Language => {try{return typeof localStorage !== 'undefined' && localStorage.getItem('7k.language') === 'en' ? 'en' : 'mn';}catch{return 'mn';}};
let language:Language = readLanguage();
const listeners = new Set<()=>void>();
export const getLanguage = () => language;
export function setLanguage(next:Language){
  if(next!=='mn'&&next!=='en')return;
  language=next;
  try{localStorage.setItem('7k.language',next);}catch{}
  listeners.forEach(fn=>fn());
}
const reverseMessages=Object.fromEntries(Object.entries(messages).map(([mn,en])=>[en,mn]));
const format=(text:string,values:unknown[])=>text.replace(/\{(\d+)\}/g,(match,index)=>Number(index)<values.length?String(values[Number(index)]??''):match);
export function translate(key:string,...values:unknown[]):string {
  const trimmed=key.trim();
  const entry=language==='en'?messages[trimmed]:reverseMessages[trimmed];
  const text=entry===undefined?key:key.slice(0,key.indexOf(trimmed))+entry+key.slice(key.indexOf(trimmed)+trimmed.length);
  if(entry===undefined&&trimmed.startsWith('[')){
    try{const issues=JSON.parse(trimmed);if(Array.isArray(issues)&&issues.every(issue=>typeof issue.message==='string'))return issues.map(issue=>translate(issue.message)).join('\n');}catch{}
  }
  return format(text,values);
}

const subscribe=(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener);};};
export function useLanguage(){const lang=useSyncExternalStore(subscribe,getLanguage,()=> 'mn' as Language);return {lang,setLang:setLanguage,t:translate};}
export function LanguageProvider({children}:{children:ReactNode}){
  const {lang}=useLanguage();
  useEffect(()=>{document.documentElement.lang=lang;document.title=translate('7K — Улаанбаатарын гүйгчдийн хамт олон');},[lang]);
  useEffect(()=>{const sync=(event:StorageEvent)=>{if(event.key==='7k.language'){language=readLanguage();listeners.forEach(fn=>fn());}};window.addEventListener('storage',sync);return()=>window.removeEventListener('storage',sync);},[]);
  return children;
}
export function LanguageSwitch(){const {lang,setLang}=useLanguage();return <AnimatedSegments className="rc-language club-language-switch" label={lang==='mn'?'Хэл':'Language'}><button type="button" lang="mn" aria-label="Монгол" aria-pressed={lang==='mn'} onClick={()=>setLang('mn')}>МОН</button><button type="button" lang="en" aria-label="English" aria-pressed={lang==='en'} onClick={()=>setLang('en')}>ENG</button></AnimatedSegments>;}
