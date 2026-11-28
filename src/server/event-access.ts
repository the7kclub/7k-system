import type {Knex} from 'knex';
import type {User} from './types';
import {experienceOf} from '../lib/event-options';
import type {EventRow} from './club';
export const isStaff=(u?:Pick<User,'role'>|null)=>u?.role==='admin'||u?.role==='organizer';
export function canReadEvent(e:EventRow|undefined,user?:Pick<User,'id'|'role'>|null){return !!e&&(isStaff(user)||(e.published&&(experienceOf(e.experience).visibility!=='members'||!!user)));}
export async function accessEvent(q:Knex,id:number,user?:Pick<User,'id'|'role'>|null){const e=await q<EventRow>('events').where({id}).first();if(!canReadEvent(e,user))throw new Error('Арга хэмжээ олдсонгүй');return e!;}
export async function attendee(q:Knex,eventId:number,userId?:number){return !!userId&&!!await q('rsvps').where({event_id:eventId,user_id:userId}).whereIn('status',['going','waitlist','pending','maybe']).first();}
export async function canSeeAlbum(q:Knex,e:EventRow,u:User){const o=experienceOf(e.experience);return canReadEvent(e,u)&&(isStaff(u)||(o.photos!=='hidden'&&(o.photosBefore||new Date(e.ends_at??e.starts_at).getTime()<Date.now())&&(o.photos==='members'||await attendee(q,e.id,u.id))));}
