import type {Knex} from 'knex';
import type {User} from './types';
import {broadcast} from './event-notifications';
export async function manage(q:Knex,user:User,id:number,action:'cancel'|'duplicate'){
 return q.transaction(async trx=>{
  const e=await trx('events').where({id}).forUpdate().first();if(!e)throw new Error('Арга хэмжээ олдсонгүй');
  if(action==='cancel'){
   if(!e.cancelled_at){await trx('events').where({id}).update({cancelled_at:trx.fn.now(),revision:e.revision+1});await broadcast(trx,id,'cancelled',`cancelled:${id}`);await trx('event_audit').insert({event_id:id,actor_id:user.id,action:'cancel'});}
   return{id};
  }
  const {id:old,created_at,cancelled_at,revision,...copy}=e;
  const [r]=await trx('events').insert({...copy,title:`${e.title} · Ноорог`,published:false,is_demo:false,checkin_code:String((await import('node:crypto')).randomInt(10000)).padStart(4,'0')}).returning('id');
  await trx('event_audit').insert({event_id:r.id,actor_id:user.id,action:'duplicate'});return{id:r.id};
 });
}
