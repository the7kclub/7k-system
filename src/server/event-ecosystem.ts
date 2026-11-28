import {z} from 'zod';
import {createServerFn} from '@tanstack/react-start';
const Id=z.number().int().positive();
export const publishAnnouncement=createServerFn({method:'POST'}).inputValidator(z.object({eventId:Id,body:z.string().trim().min(1).max(3000)})).handler(async({data})=>{
 const user=await(await import('./session')).requireUser();return(await import('./event-feed-store')).postComment((await import('./db')).db(),user,data.eventId,data.body,true);
});
export const moderatePost=createServerFn({method:'POST'}).inputValidator(z.object({id:Id,action:z.enum(['edit','delete','report']),body:z.string().trim().max(3000).optional()})).handler(async({data})=>{
 const user=await(await import('./session')).requireUser();if(data.action==='edit'&&!data.body)throw new Error('Сэтгэгдлээ бичнэ үү');await(await import('./event-feed-store')).changeComment((await import('./db')).db(),user,data.id,data.action,data.body);return {ok:true};
});
export const decideRsvp=createServerFn({method:'POST'}).inputValidator(z.object({eventId:Id,userId:Id,approve:z.boolean()})).handler(async({data})=>{
 const user=await(await import('./session')).requireUser();if(user.role==='user')throw new Error('Эрх хүрэхгүй байна');await(await import('./event-rsvp')).approveRsvp((await import('./db')).db(),data.eventId,data.userId,data.approve,user.id);return{ok:true};
});
export const notificationPreference=createServerFn({method:'POST'}).inputValidator(z.object({eventId:Id,notify:z.boolean()})).handler(async({data})=>{
 const user=await(await import('./session')).requireUser();await(await import('./db')).db()('rsvps').where({event_id:data.eventId,user_id:user.id}).update({notify:data.notify});return{ok:true};
});
export const eventInbox=createServerFn({method:'GET'}).handler(async()=>{
 const user=await(await import('./session')).requireUser(),q=(await import('./db')).db();await(await import('./event-notifications')).materializeReminders(q);
 const rows=await q('event_notifications as n').join('events as e','e.id','n.event_id').join('rsvps as r',function(){this.on('r.event_id','n.event_id').andOn('r.user_id','n.user_id');}).where({'n.user_id':user.id,'r.notify':true,'e.published':true}).orderBy('n.id','desc').limit(50).select('n.*','e.title','e.starts_at');
 return rows.map(r=>({id:r.id,eventId:r.event_id,title:r.title,kind:r.kind,body:r.body,read:!!r.read_at,createdAt:new Date(r.created_at).toISOString()}));
});
export const readNotification=createServerFn({method:'POST'}).inputValidator(z.object({id:Id})).handler(async({data})=>{const user=await(await import('./session')).requireUser();await(await import('./db')).db()('event_notifications').where({id:data.id,user_id:user.id}).update({read_at:new Date()});return{ok:true};});
export const manageEvent=createServerFn({method:'POST'}).inputValidator(z.object({id:Id,action:z.enum(['cancel','duplicate'])})).handler(async({data})=>{
 const user=await(await import('./session')).requireUser();if(user.role==='user')throw new Error('Эрх хүрэхгүй байна');return(await import('./event-management')).manage((await import('./db')).db(),user,data.id,data.action);
});
