import type {EventItem} from "../../server/types";
// Adapted from guigch src/lib/ics.ts; date-only events and UTF-8 byte folding.
import {safeWebUrl,shiftDate,type NativeRace} from './model';
export type Lang='mn'|'en';
export const raceName=(r:NativeRace,l:Lang)=>l==='en'?(r.nameEn||r.nameMn):r.nameMn;
export const raceLocation=(r:NativeRace,l:Lang)=>l==='en'?(r.locationEn||r.locationMn):r.locationMn;
const esc=(s:string)=>s.replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\r\n|\r|\n/g,'\\n').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'');
function fold(s:string){let line='',bytes=0;const out:string[]=[];for(const char of s){const n=new TextEncoder().encode(char).length;if(bytes+n>75){out.push(line);line=' ';bytes=1;}line+=char;bytes+=n;}out.push(line);return out.join('\r\n');}
const compact=(s:string)=>s.replaceAll('-','');
export function buildIcs(races:NativeRace[],lang:Lang){const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//7K//Race Calendar//EN','CALSCALE:GREGORIAN'];for(const r of races){const desc=[lang==='en'?r.descriptionEn:r.descriptionMn,r.distances.join(' · '),r.priceInfo,safeWebUrl(r.courseMapUrl)].filter(Boolean).join('\n');lines.push('BEGIN:VEVENT',`UID:7k-race-${r.id}@the7k.club`,`DTSTAMP:${new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')}`,`DTSTART;VALUE=DATE:${compact(r.date)}`,`DTEND;VALUE=DATE:${compact(shiftDate(r.date,1))}`,`SUMMARY:${esc(raceName(r,lang))}`,`LOCATION:${esc(raceLocation(r,lang))}`,`DESCRIPTION:${esc(desc)}`);if(safeWebUrl(r.registerUrl))lines.push(`URL:${esc(safeWebUrl(r.registerUrl))}`);lines.push('END:VEVENT');}lines.push('END:VCALENDAR');return lines.map(fold).join('\r\n')+'\r\n';}
export function downloadIcs(races:NativeRace[],lang:Lang){const url=URL.createObjectURL(new Blob([buildIcs(races,lang)],{type:'text/calendar;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='7k-races.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export function googleCalendarUrl(r:NativeRace,lang:Lang){return 'https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:raceName(r,lang),dates:`${compact(r.date)}/${compact(shiftDate(r.date,1))}`,location:raceLocation(r,lang),details:[lang==='en'?r.descriptionEn:r.descriptionMn,safeWebUrl(r.registerUrl)].join('\n')});}

/** One export for dated races and timed club events; linked races are removed by calendarSources. */
export function buildCombinedIcs(races:NativeRace[],events:EventItem[],lang:Lang) {
 const compactTime=(date:string)=>new Date(date).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
 const items=events.flatMap(e=>[
  'BEGIN:VEVENT',`UID:7k-event-${e.id}@the7k.club`,`DTSTAMP:${compactTime(new Date().toISOString())}`,
  `SEQUENCE:${e.revision??0}`,`DTSTART:${compactTime(e.startsAt)}`,...(e.endsAt?[`DTEND:${compactTime(e.endsAt)}`]:[]),...(e.cancelledAt?["STATUS:CANCELLED"]:[]),`URL:https://www.the7k.club/events/${e.id}`,`SUMMARY:${esc(e.title)}`,`LOCATION:${esc(e.place)}`,
  `DESCRIPTION:${esc(e.description)}`,'END:VEVENT',
 ]).map(fold).join('\r\n');
 return buildIcs(races.filter(r=>!r.dateApprox),lang).replace('END:VCALENDAR',items?items+'\r\nEND:VCALENDAR':'END:VCALENDAR');
}
export function downloadCombinedIcs(races:NativeRace[],events:EventItem[],lang:Lang) {
 const url=URL.createObjectURL(new Blob([buildCombinedIcs(races,events,lang)],{type:'text/calendar;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='7k-calendar.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
