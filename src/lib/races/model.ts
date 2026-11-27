import {z} from 'zod';
export const categories=['road','trail','ultra','fun'] as const;
export const statuses=['open','closing_soon','waitlist'] as const;
export function safeWebUrl(value:string):string {
  if(!value)return '';
  try {
    const u=new URL(value),h=u.hostname.toLowerCase().replace(/\.$/,'');
    if(!['http:','https:'].includes(u.protocol)||u.username||u.password||h==='localhost'||h.endsWith('.localhost')||h.endsWith('.internal')||h.endsWith('.local'))return '';
    if(h.startsWith('[')){const ip=h.slice(1,-1);if(ip==='::'||ip==='::1'||/^(fc|fd|fe[89ab]|ff)/i.test(ip)||ip.startsWith('::ffff:')||ip.startsWith('2001:db8:'))return '';}
    else if(/^[\d.]+$/.test(h)){const [a,b,c]=h.split('.').map(Number);if(a===0||a===10||a===127||a>=224||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&b===168||a===100&&b>=64&&b<=127||a===198&&(b===18||b===19)||a===192&&b===0||a===198&&b===51&&c===100||a===203&&b===0&&c===113)return '';}
    else if(!h.includes('.'))return '';
    return u.href;
  }catch{return '';}
}
const web=z.string().trim().max(2000).refine(s=>!s||!!safeWebUrl(s),'URL: https://…');
export const raceSchema=z.object({
  nameMn:z.string().trim().min(1).max(200),nameEn:z.string().trim().max(200),date:z.iso.date(),
  locationMn:z.string().trim().max(300),locationEn:z.string().trim().max(300),organizerMn:z.string().trim().max(200),organizerEn:z.string().trim().max(200),
  category:z.enum(categories),distances:z.array(z.string().trim().min(1).max(80)).max(20),status:z.enum(statuses),registerUrl:web,
  descriptionMn:z.string().max(10000),descriptionEn:z.string().max(10000),elevationGainM:z.number().int().min(0).max(100000).nullable(),
  priceInfo:z.string().max(500),regDeadline:z.iso.date().nullable(),courseMapUrl:web,
}).refine(v=>!v.regDeadline||v.regDeadline<=v.date,{path:['regDeadline'],message:'Registration deadline must be on or before the race date / Бүртгэл хаах өдөр уралдаанаас хойш байж болохгүй.'});
export type RaceDraft=z.infer<typeof raceSchema>;
export interface NativeRace extends RaceDraft {dateApprox?:boolean;id:number;isDemo:boolean;ownerId?:number|null;reviewStatus?:string;sourceId?:string|null}
export interface Submission {id:number;payload:RaceDraft;kind:string;status:string;race_id:number|null;published_race_id:number|null;review_note:string;user_id:number}
export interface OrganizerDetails {contactPerson:string;email:string;phone:string;website:string;proof:string;previousEventUrl:string;logoUrl:string}
export interface Organizer {id:number;org_name:string;status:string;details:OrganizerDetails;review_note:string}
export const organizerSchema=z.object({orgName:z.string().trim().min(1).max(200),contactPerson:z.string().trim().min(1).max(200),email:z.email().max(320),phone:z.string().trim().min(5).max(40),website:web.refine(Boolean),proof:z.string().trim().min(10).max(4000),previousEventUrl:web,logoUrl:web});
export const emptyRace:RaceDraft={nameMn:'',nameEn:'',date:'',locationMn:'',locationEn:'',organizerMn:'',organizerEn:'',category:'road',distances:[],status:'open',registerUrl:'',descriptionMn:'',descriptionEn:'',elevationGainM:null,priceInfo:'',regDeadline:null,courseMapUrl:''};
export const dateParts=(s:string)=>s.split('-').map(Number);
export function shiftDate(s:string,days:number){const [y,m,d]=dateParts(s);return new Date(Date.UTC(y,m-1,d+days)).toISOString().slice(0,10);}
export function shiftMonth(s:string,n:number){const [y,m]=dateParts(s);return new Date(Date.UTC(y,m-1+n,1)).toISOString().slice(0,7);}
export function monthCells(month:string):(string|null)[]{const [y,m]=dateParts(month),offset=(new Date(Date.UTC(y,m-1,1)).getUTCDay()+6)%7,days=new Date(Date.UTC(y,m,0)).getUTCDate();const a:(string|null)[]=Array(offset).fill(null);for(let d=1;d<=days;d++)a.push(`${month}-${String(d).padStart(2,'0')}`);while(a.length%7)a.push(null);return a;}
