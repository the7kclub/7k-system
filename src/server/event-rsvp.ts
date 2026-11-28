import type {Knex} from 'knex';
import type {EventRow} from './club';
import type {RsvpStatus} from './types';
import type {RsvpDetails} from '../lib/event-options';
import {experienceOf} from '../lib/event-options';
import * as club from './club';
import {eventPhase} from '../lib/event-state';
import {notify} from './event-notifications';

export async function respond(k:Knex,userId:number,eventId:number,answer:'going'|'maybe'|'declined',details?:RsvpDetails){
 return k.transaction(async trx=>{
  const e=await trx<EventRow>('events').where({id:eventId}).forUpdate().first();
  if(!e||!e.published)throw new Error('Арга хэмжээ олдсонгүй');
  if(e.cancelled_at||eventPhase(e.starts_at,e.rsvp_closes_at)!=='open')throw new Error('Энэ гүйлтийн бүртгэл хаагдсан');
  const o=experienceOf(e.experience),had=await trx('rsvps').where({event_id:eventId,user_id:userId}).first();
  if(answer==='maybe'&&!o.allowMaybe)throw new Error('Энэ хариултыг зөвшөөрөхгүй.');
  const d=details??{...had?.details,plusOnes:had?.plus_ones??0,notify:had?.notify??true};
  const plus=answer==='going'?(d.plusOnes??0):0;
  if(!Number.isInteger(plus)||plus<0||plus>o.maxPlusOnes)throw new Error('Нэмэлт хүний тоог шалгана уу.');
  if(answer==='going'){
   if(o.distances.length&&!o.distances.includes(d.distance??''))throw new Error('Зайгаа сонгоно уу.');
   if(o.paces.length&&!o.paces.includes(d.pace??''))throw new Error('Хурдны бүлгээ сонгоно уу.');
   for(const question of o.questions)if(!d.answers?.[question]?.trim())throw new Error('Шаардлагатай асуултад хариулна уу.');
  }
  let status:RsvpStatus=answer;
  if(answer==='going'){
   if(o.approval&&!['going','waitlist'].includes(had?.status))status='pending';
   else{
    const used=Number((await trx('rsvps').where({event_id:eventId,status:'going'}).whereNot('user_id',userId).select(trx.raw('coalesce(sum(1+plus_ones),0) as n')).first())?.n??0);
    const queued=await trx('rsvps').where({event_id:eventId,status:'waitlist'}).whereNot('user_id',userId).first();
    if((e.capacity!=null&&used+1+plus>e.capacity)||(queued&&had?.status!=='going')){if(!o.waitlist)throw new Error('Суудал дүүрсэн.');status='waitlist';}
   }
  }
  const values={status,plus_ones:plus,details:JSON.stringify({distance:d.distance??'',pace:d.pace??'',answers:d.answers??{},firstTime:!!d.firstTime}),notify:d.notify??true};
  const changed=!had||had.status!==status||had.plus_ones!==plus;
  if(had)await trx('rsvps').where({id:had.id}).update({...values,...(changed?{updated_at:trx.fn.now()}:{})});
  else await trx('rsvps').insert({...values,event_id:eventId,user_id:userId});
  if(had?.status==='going')await club.promoteWaitlist(trx,e);
  if(changed)await notify(trx,eventId,userId,'rsvp',`rsvp:${eventId}:${userId}:${status}:${had?new Date(had.updated_at).toISOString():'first'}`,status);
  return club.eventItem(trx,eventId,userId);
 });
}
export async function withdraw(k:Knex,userId:number,eventId:number){return k.transaction(async trx=>{
 const e=await trx<EventRow>('events').where({id:eventId}).forUpdate().first();if(!e||!e.published)throw new Error('Арга хэмжээ олдсонгүй');
 if(new Date(e.starts_at).getTime()<=Date.now())throw new Error('Өнгөрсөн арга хэмжээний бүртгэлийг өөрчлөх боломжгүй.');
 const [gone]=await trx('rsvps').where({event_id:eventId,user_id:userId}).delete().returning('status');
 if(gone?.status==='going')await club.promoteWaitlist(trx,e);return club.eventItem(trx,eventId,userId);
});}
export async function approveRsvp(k:Knex,eventId:number,userId:number,approve:boolean,actorId:number){return k.transaction(async trx=>{
 const e=await trx<EventRow>('events').where({id:eventId}).forUpdate().first();
 if(!e||e.cancelled_at||eventPhase(e.starts_at,e.rsvp_closes_at)!=='open')throw new Error('Энэ гүйлтийн бүртгэл хаагдсан');
 const r=await trx('rsvps').where({event_id:eventId,user_id:userId,status:'pending'}).first();if(!r)throw new Error('Хүлээгдэж буй хүсэлт олдсонгүй.');
 let status:RsvpStatus=approve?'going':'declined';
 if(approve){const used=Number((await trx('rsvps').where({event_id:eventId,status:'going'}).select(trx.raw('coalesce(sum(1+plus_ones),0) as n')).first())?.n??0);if(e.capacity!=null&&used+1+r.plus_ones>e.capacity){if(!experienceOf(e.experience).waitlist)throw new Error('Суудал дүүрсэн.');status='waitlist';}}
 await trx('rsvps').where({id:r.id}).update({status,updated_at:trx.fn.now()});await trx('event_audit').insert({event_id:eventId,actor_id:actorId,subject_id:userId,action:approve?'approve':'reject'});
 await notify(trx,eventId,userId,'approval',`approval:${r.id}:${new Date(r.updated_at).toISOString()}`,status);
});}
