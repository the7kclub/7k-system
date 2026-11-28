/** Host-entered configuration, shared by the invite and management forms. */
export interface EventExperience {
  visibility: 'public'|'unlisted'|'members';
  guestList: 'members'|'attendees'|'hidden';
  showCounts: boolean; showSelections: boolean;
  distances: string[]; paces: string[]; questions: string[];
  maxPlusOnes: number; approval: boolean; waitlist: boolean; allowMaybe: boolean;
  feed: boolean; photos: 'members'|'attendees'|'hidden'; photosBefore: boolean;
  reminders: number[];
  host: string; routeUrl: string; agenda: string; instructions: string; faq: string; sponsors: string; recap: string;
}
export const defaultExperience: EventExperience = {
  visibility:'public',guestList:'members',showCounts:true,showSelections:false,
  distances:[],paces:[],questions:[],maxPlusOnes:0,approval:false,waitlist:true,allowMaybe:true,
  feed:true,photos:'members',photosBefore:false,reminders:[24,2],
  host:'',routeUrl:'',agenda:'',instructions:'',faq:'',sponsors:'',recap:'',
};
export const experienceOf=(value?:Partial<EventExperience>|null):EventExperience=>({...defaultExperience,...value});
export interface RsvpDetails {distance?:string;pace?:string;plusOnes?:number;answers?:Record<string,string>;firstTime?:boolean;notify?:boolean}
