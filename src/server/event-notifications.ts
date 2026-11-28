import type {Knex} from 'knex';
import {experienceOf} from '../lib/event-options';
import type {EventRow} from './club';
export async function notify(q:Knex,eventId:number,userId:number,kind:string,dedupe:string,body=''){
  const r=await q('rsvps').where({event_id:eventId,user_id:userId,notify:true}).first();
  if(r)await q('event_notifications').insert({event_id:eventId,user_id:userId,kind,dedupe,body}).onConflict(['user_id','dedupe']).ignore();
}
export async function broadcast(q:Knex,eventId:number,kind:string,dedupe:string,body=''){
  const rows=await q('rsvps').where({event_id:eventId,notify:true}).whereIn('status',['going','maybe','waitlist','pending']);
  if(rows.length)await q('event_notifications').insert(rows.map(r=>({event_id:eventId,user_id:r.user_id,kind,dedupe,body}))).onConflict(['user_id','dedupe']).ignore();
}
/** Persistent inbox reminders are materialized from real due times. Safe across processes/restarts. */
export async function materializeReminders(q:Knex,now=new Date()){
  const events=await q<EventRow>('events').where({published:true}).whereNull('cancelled_at').where('starts_at','>',now).where('starts_at','<=',new Date(now.getTime()+7*86400000));
  for(const candidate of events)await q.transaction(async trx=>{
    const e=await trx<EventRow>('events').where({id:candidate.id,published:true}).whereNull('cancelled_at').where('starts_at','>',now).forUpdate().first();if(!e)return;
    for(const h of experienceOf(e.experience).reminders){const due=new Date(e.starts_at).getTime()-h*3600000;if(due>now.getTime())continue;
      const guests=await trx('rsvps').where({event_id:e.id,status:'going',notify:true}).where('updated_at','<=',new Date(due));
      if(guests.length)await trx('event_notifications').insert(guests.map(r=>({event_id:e.id,user_id:r.user_id,kind:'reminder',dedupe:`reminder:${e.id}:${new Date(e.starts_at).toISOString()}:${h}`,body:String(h)}))).onConflict(['user_id','dedupe']).ignore();
    }
  });
}
export function startEventReminders(q:Knex){let running=false;const tick=async()=>{if(running)return;running=true;try{await materializeReminders(q);}catch{console.error('Event reminders will retry.');}finally{running=false;}};void tick();const timer=setInterval(()=>void tick(),60000);timer.unref();return ()=>clearInterval(timer);}
