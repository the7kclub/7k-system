import type {Knex} from 'knex';
import type {User,EventComment} from './types';
import {accessEvent,isStaff,attendee} from './event-access';
import {experienceOf} from '../lib/event-options';
import {clubIdOf,iso} from './club';
import {broadcast} from './event-notifications';
export async function requirePosting(q:Knex,eventId:number,user:User){const e=await accessEvent(q,eventId,user);if(!isStaff(user)&&(!e.published||e.cancelled_at||!experienceOf(e.experience).feed||!await attendee(q,eventId,user.id)))throw new Error('Мессеж бичихийн тулд арга хэмжээнд бүртгүүлнэ үү.');return e;}
export async function readFeed(q:Knex,eventId:number,user?:User|null,before?:number):Promise<{comments:EventComment[];announcements:EventComment[];hasMore:boolean}>{
 const e=await accessEvent(q,eventId,user),o=experienceOf(e.experience),staff=isStaff(user);
 const query=()=>q('event_comments as c').join('users as u','u.id','c.user_id').leftJoin('member_details as md','md.user_id','u.id').leftJoin('club_media as ma','ma.id','md.avatar_media_id').where('c.event_id',eventId).select('c.*','u.name','u.club_no','u.is_demo','ma.id as avatar_asset','ma.external_url as avatar_external','ma.storage_path as avatar_storage').select(q('event_reports').whereRaw('comment_id=c.id').count('*').as('reports')).orderBy('c.id','desc');
 const comments=o.feed&&user&&(staff||await attendee(q,eventId,user.id))?await query().where('c.announcement',false).modify(b=>{if(before)b.where('c.id','<',before);}).limit(31):[];
 const announcements=await query().where('c.announcement',true).limit(30);
 const shape=(r:any):EventComment=>({avatarUrl:user?r.avatar_external||(r.avatar_storage?`/media/${r.avatar_asset}`:null):null,id:r.id,name:r.name,clubId:clubIdOf(r.club_no),body:r.body,createdAt:iso(r.created_at),isDemo:!!r.is_demo,announcement:r.announcement,editedAt:r.edited_at?iso(r.edited_at):null,canEdit:staff||r.user_id===user?.id,...(staff?{reportCount:Number(r.reports)}:{})});
 return {comments:comments.slice(0,30).map(shape),announcements:announcements.map(shape),hasMore:comments.length>30};
}
export async function postComment(q:Knex,user:User,eventId:number,body:string,announcement:boolean){
 return q.transaction(async trx=>{
  if(announcement&&!isStaff(user))throw new Error('Эрх хүрэхгүй байна');
  await requirePosting(trx,eventId,user);
  await trx.raw('select pg_advisory_xact_lock(?, ?)',[712,user.id]);
  const n=Number((await trx('event_comments').where({user_id:user.id}).where('created_at','>',new Date(Date.now()-60000)).count('* as n').first())?.n??0);if(n>=5)throw new Error('Түр хүлээгээд дахин бичнэ үү.');
  const [r]=await trx('event_comments').insert({event_id:eventId,user_id:user.id,body,announcement}).returning('*');
  if(announcement)await broadcast(trx,eventId,'announcement',`announcement:${r.id}`,body);
  return {id:r.id,name:user.name,clubId:user.clubId,body,createdAt:iso(r.created_at),isDemo:false,announcement,canEdit:true};
 });
}
export async function changeComment(q:Knex,user:User,id:number,action:'edit'|'delete'|'report',body=''){
 const c=await q('event_comments').where({id}).first();if(!c)throw new Error('Мессеж олдсонгүй.');await accessEvent(q,c.event_id,user);
 if(action==='report'){const e=await accessEvent(q,c.event_id,user);if(!isStaff(user)&&(!experienceOf(e.experience).feed||!await attendee(q,c.event_id,user.id)))throw new Error('Эрх хүрэхгүй байна');await q('event_reports').insert({comment_id:id,user_id:user.id}).onConflict(['comment_id','user_id']).ignore();return;}
 if(c.user_id!==user.id&&!isStaff(user))throw new Error('Эрх хүрэхгүй байна');
 if(action==='edit'&&!c.announcement&&body.length>1000)throw new Error('Мессеж 1000 тэмдэгтээс хэтрэхгүй.');
 if(action==='edit'&&!isStaff(user))await requirePosting(q,c.event_id,user);
 if(action==='edit')await q('event_comments').where({id}).update({body,edited_at:q.fn.now()});
 else await q.transaction(async trx=>{await trx('event_comments').where({id}).delete();await trx('event_audit').insert({event_id:c.event_id,actor_id:user.id,action:'remove_post',subject_id:c.user_id});});
}
