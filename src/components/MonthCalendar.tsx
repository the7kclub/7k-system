import {useLanguage as useSiteLanguage, translate as uiText} from "../lib/i18n";
import {useEffect,useRef,useState} from 'react';
import {monthCells,shiftDate,shiftMonth} from '../lib/races/model';

export interface CalendarMark {id:string;date:string;title:string;kind?:string}
interface Props {month:string;items:CalendarMark[];selectedDay?:string;onMonthChange:(month:string)=>void;onSelectDay:(day:string,trigger:HTMLElement)=>void;lang?:'mn'|'en';toolbar?:boolean}
const WEEKDAYS={mn:['Дав','Мяг','Лха','Пүр','Баа','Бям','Ням'],en:['Mon','Tue','Wed','Thu','Fri','Sat','Sun']};
export function monthLabel(month:string,lang:'mn'|'en'='mn'){return lang==='mn'?uiText("{0} оны {1}-р сар", month.slice(0,4), Number(month.slice(5))):new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(`${month}-01T00:00:00Z`));}
export function MonthCalendar({month,items,selectedDay,onMonthChange,onSelectDay,lang='mn',toolbar=true}:Props){
  useSiteLanguage();
 const grid=useRef<HTMLDivElement>(null),pending=useRef<string|null>(null),[focus,setFocus]=useState(`${month}-01`);
 // Focus is transient. The month remains controlled by the route, including browser Back.
 const currentFocus=focus.startsWith(month+'-')?focus:`${month}-01`;
 const cells=monthCells(month),label=monthLabel(month,lang);
 const clock=new Intl.DateTimeFormat('en',{timeZone:'Asia/Ulaanbaatar',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
 const part=(key:string)=>clock.find(p=>p.type===key)!.value;
 const today=`${part('year')}-${part('month')}-${part('day')}`;
 useEffect(()=>{const date=pending.current;if(date?.startsWith(month+'-')){const cell=grid.current?.querySelector<HTMLElement>(`[data-date="${date}"]`);if(cell){pending.current=null;cell.focus();}}},[month,currentFocus]);
 function move(date:string){pending.current=date;setFocus(date);if(!date.startsWith(month+'-'))onMonthChange(date.slice(0,7));}
 return <div className="month-calendar">
  {toolbar&&<div className="mc-toolbar"><button className="rc-icon" type="button" aria-label={lang==='mn'?uiText("Өмнөх сар"):'Previous month'} onClick={()=>onMonthChange(shiftMonth(month,-1))}>←</button><h2 className="mc-title" aria-live="polite">{label}</h2><button className="rc-icon" type="button" aria-label={lang==='mn'?uiText("Дараагийн сар"):'Next month'} onClick={()=>onMonthChange(shiftMonth(month,1))}>→</button></div>}
  <div className="rc-weekdays" aria-hidden="true">{WEEKDAYS[lang].map(w=><span key={w}>{w}</span>)}</div>
  <div className="rc-grid" role="grid" aria-label={label} ref={grid}>
   {Array.from({length:cells.length/7},(_,week)=><div className="rc-week" role="row" key={week}>{cells.slice(week*7,week*7+7).map((date,i)=>{
    if(!date)return <div role="gridcell" aria-disabled="true" key={`blank-${i}`} className="rc-cell rc-cell--empty"/>;
    const marks=items.filter(item=>item.date===date);
    return <div role="gridcell" key={date} data-date={date} className={`rc-cell${marks.length?' rc-cell--race':''}`} tabIndex={currentFocus===date?0:-1} aria-selected={date===selectedDay} aria-current={date===today?'date':undefined} aria-label={`${date}${marks.length?' · '+marks.map(m=>m.title).join(', '):''}`} onFocus={()=>setFocus(date)} onClick={e=>onSelectDay(date,e.currentTarget)} onKeyDown={e=>{
     const delta:Record<string,number>={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7};
     if(e.key in delta){e.preventDefault();move(shiftDate(date,delta[e.key]));}
     else if(e.key==='Home'||e.key==='End'){e.preventDefault();move(e.key==='Home'?`${month}-01`:cells.filter((d):d is string=>!!d).at(-1)!);}
     else if(e.key==='PageUp'||e.key==='PageDown'){e.preventDefault();move(`${shiftMonth(month,e.key==='PageUp'?-1:1)}-01`);}
     else if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelectDay(date,e.currentTarget);}
    }}><span className="rc-cell-day">{Number(date.slice(8))}</span><div className="rc-indicators">{marks.map(mark=><span key={mark.id} className={`rc-indicator rc-indicator--${mark.kind??'road'}`}><i aria-hidden="true"/><span>{mark.title}</span></span>)}</div>{!!marks.length&&<span className="rc-cell-count" aria-hidden="true">{marks.length}</span>}</div>;
   })}</div>)}
  </div>
 </div>;
}
