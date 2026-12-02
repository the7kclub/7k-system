import {canSeeAlbum,isStaff} from "./event-access";
import {experienceOf} from "../lib/event-options";
import {randomUUID} from "node:crypto";
import {db} from "./db";
import {buildProfile,clubIdOf,iso} from "./club";
import type {Knex} from "knex";
import type {User} from "./types";
import type {Album,AlbumCard,ImageInput,Medal,MemberCard,MemberProfile} from "./member-types";
type Q=Knex|Knex.Transaction;

import {safeImageUrl,socialUrl} from "../lib/member-input";
export {safeImageUrl,socialUrl} from "../lib/member-input";
export const imageUrl=(r:any):string|null=>r?.external_url||r?.storage_path? r.external_url||`/media/${r.id}`:null;
export async function memberAvatar(q:Q,id:number){return imageUrl(await q("club_media as m").join("member_details as d","d.avatar_media_id","m.id").where("d.user_id",id).select("m.*").first());}
async function card(q:Q,u:any):Promise<MemberCard>{return {name:u.name,clubId:clubIdOf(u.club_no),joinedAt:iso(u.created_at),avatarUrl:await memberAvatar(q,u.id)};}
export async function members(q:Q,find:string,page:number){
  const query=q("users").where({is_demo:false});
  if(find.trim()){const term=`%${find.trim().replace(/[\\%_]/g,"\\$&")}%`;query.where(b=>b.whereILike("name",term).orWhereRaw("('7K-' || lpad(club_no::text,greatest(4,length(club_no::text)),'0')) ilike ?",[term]));}
  const count=Number((await query.clone().count("* as n").first())?.n??0);
  const rows=await query.select("id","name","club_no","created_at").orderBy("club_no").limit(24).offset((page-1)*24);
  return {members:await Promise.all(rows.map(u=>card(q,u))),total:count};
}
export async function medals(q:Q,userId:number):Promise<Medal[]>{
  const rows=await q("member_medals as x").leftJoin("club_media as m","m.id","x.media_id").where("x.user_id",userId).orderBy([{column:"x.earned_year",order:"desc",nulls:"last"},{column:"x.earned_on",order:"desc",nulls:"last"},{column:"x.id",order:"desc"}]).select("x.*","m.id as asset_id","m.storage_path","m.external_url");
  return rows.map(r=>({id:r.id,title:r.title,raceName:r.race_name,earnedOn:r.earned_on,earnedYear:r.earned_year??(r.earned_on?Number(r.earned_on.slice(0,4)):null),distance:r.distance,imageUrl:imageUrl({...r,id:r.asset_id}),assetId:r.asset_id??null}));
}
export async function profile(q:Q,viewer:User,clubId:string):Promise<MemberProfile>{
  const n=Number(clubId.slice(3));const u=await q("users").where({club_no:n}).first("id","name","role","club_no","is_demo","created_at");
  if(!u)throw new Error("Гишүүн олдсонгүй.");
  const p=await buildProfile(q,u,viewer.id,true),d=await q("member_details").where({user_id:u.id}).first();
  const shared=new Set(await q("attendance").where({user_id:viewer.id}).pluck("event_id"));
  return {...await card(q,u),isOwn:u.id===viewer.id,isDemo:!!u.is_demo,avatarAssetId:d?.avatar_media_id??null,instagramUrl:d?.instagram_url??"",stravaUrl:d?.strava_url??"",stats:p.stats,achievements:p.achievements,history:p.history,sharedEvents:u.id===viewer.id?[]:p.history.filter(e=>shared.has(e.eventId)),medals:await medals(q,u.id)};
}
export async function asset(q:Q,userId:number,purpose:string,input:ImageInput,oldId?:string|null):Promise<string|null>{
  if(input.assetId){const m=await q("club_media").where({id:input.assetId,user_id:userId,purpose}).first();if(!m)throw new Error("Зургийн эрх хүрэхгүй.");return m.id;}
  if(!input.imageUrl?.trim())return null;
  const url=safeImageUrl(input.imageUrl);
  if(oldId){const old=await q("club_media").where({id:oldId,user_id:userId,purpose}).first();if(old?.external_url===url)return old.id;}
  const id=randomUUID();await q("club_media").insert({id,user_id:userId,purpose,external_url:url});return id;
}
export async function saveDetails(user:User,input:{name?:string;instagramUrl:string;stravaUrl:string}&ImageInput,k:Q=db()){
  const instagram=socialUrl(input.instagramUrl,"instagram"),strava=socialUrl(input.stravaUrl,"strava");
  await k.transaction(async q=>{const old=await q("member_details").where({user_id:user.id}).first();const id=await asset(q,user.id,"avatar",input,old?.avatar_media_id);await q("member_details").insert({user_id:user.id,avatar_media_id:id,instagram_url:instagram,strava_url:strava}).onConflict("user_id").merge();if(input.name)await q("users").where({id:user.id}).update({name:input.name});});
}
export async function saveMedal(user:User,input:{id?:number;title:string;raceName:string;earnedOn?:string;earnedYear?:number;distance:string}&ImageInput,k:Q=db()){
  await k.transaction(async q=>{const old=input.id?await q("member_medals").where({id:input.id,user_id:user.id}).forUpdate().first():null;if(input.id&&!old)throw new Error("Медаль олдсонгүй.");
    const media=await asset(q,user.id,"medal",input,old?.media_id);const row={title:input.title,race_name:input.raceName,earned_on:input.earnedOn||null,earned_year:input.earnedYear??(input.earnedOn?Number(input.earnedOn.slice(0,4)):null),distance:input.distance,media_id:media};
    if(old)await q("member_medals").where({id:old.id,user_id:user.id}).update(row);else await q("member_medals").insert({...row,user_id:user.id});
  });
}
export async function deleteMedal(q:Q,userId:number,id:number){const n=await q("member_medals").where({id,user_id:userId}).delete();if(!n)throw new Error("Медаль олдсонгүй.");}
export async function pastEvent(q:Q,id:number){const row=await q("events").where({id,published:true}).where("starts_at","<",new Date()).first();if(!row)throw new Error("Өнгөрсөн нийтэлсэн эвент шаардлагатай.");return row;}
export async function albums(q:Q,year?:number,user?:User):Promise<AlbumCard[]>{
  const query=q("events as e").join("event_photos as p","p.event_id","e.id").where({"e.published":true,"p.published":true}).where("e.starts_at","<",new Date()).groupBy("e.id").select("e.id","e.title","e.starts_at","e.place","e.is_demo").count("p.id as n").orderBy("e.starts_at","desc");
  if(year){query.where("e.starts_at",">=",new Date(`${year}-01-01T00:00:00+08:00`)).where("e.starts_at","<",new Date(`${year+1}-01-01T00:00:00+08:00`));}
  const visible=[];for(const r of await query){const e=await q("events").where({id:r.id}).first();if(user?await canSeeAlbum(q,e,user):experienceOf(e.experience).photos==="members")visible.push(r);}
  return Promise.all(visible.map(async r=>{const m=await q("event_photos as p").join("club_media as m","m.id","p.media_id").where({"p.event_id":r.id,"p.published":true}).orderBy("p.id").select("m.*").first();return {eventId:Number(r.id),title:String(r.title),date:iso(r.starts_at as unknown as Date),place:String(r.place),coverUrl:imageUrl(m),photoCount:Number(r.n),isDemo:!!r.is_demo};}));
}
export async function album(q:Q,user:User,id:number,page=1,photoId?:number):Promise<Album>{
  const e=await q("events").where({id,published:true}).first();if(!e||!await canSeeAlbum(q,e,user))throw new Error("Зургийн эрх хүрэхгүй.");
  if(photoId&&await q("event_photos").where({event_id:id,id:photoId,published:true}).first()){const ahead=Number((await q("event_photos").where({event_id:id,published:true}).where("id",">",photoId).count("* as n").first())?.n??0);page=Math.floor(ahead/24)+1;}
  const count=Number((await q("event_photos").where({event_id:id,published:true}).count("* as n").first())?.n??0);
  const rows=await q("event_photos as p").join("club_media as m","m.id","p.media_id").join("users as u","u.id","p.user_id").where({"p.event_id":id,"p.published":true}).orderBy("p.id","desc").limit(24).offset((page-1)*24).select("p.id","p.caption","p.user_id","u.name","u.club_no","u.created_at","m.id as asset_id","m.storage_path","m.external_url");
  const photos=await Promise.all(rows.map(async r=>({id:r.id,caption:r.caption,imageUrl:imageUrl({...r,id:r.asset_id})!,author:await card(q,{...r,id:r.user_id}),canDelete:r.user_id===user.id||user.role!=="user"})));
  return {eventId:e.id,title:e.title,date:iso(e.starts_at),place:e.place,coverUrl:photos[0]?.imageUrl??null,photoCount:count,isDemo:!!e.is_demo,photos,page,pages:Math.max(1,Math.ceil(count/24)),canUpload:!e.cancelled_at&&(experienceOf(e.experience).photosBefore||new Date(e.ends_at??e.starts_at).getTime()<Date.now())&&(isStaff(user)||experienceOf(e.experience).photos!=="hidden")};
}
export async function addPhoto(user:User,input:{eventId:number;caption:string}&ImageInput,k:Q=db()){
  return k.transaction(async q=>{const e=await q("events").where({id:input.eventId,published:true}).forUpdate().first();if(!e)throw new Error("Өнгөрсөн нийтэлсэн эвент шаардлагатай.");if(!experienceOf(e.experience).photosBefore&&new Date(e.ends_at??e.starts_at).getTime()>Date.now())throw new Error("Өнгөрсөн нийтэлсэн эвент шаардлагатай.");if(e.cancelled_at||!await canSeeAlbum(q,e,user))throw new Error("Зургийн эрх хүрэхгүй.");await q.raw("select pg_advisory_xact_lock(?, ?)",[711,user.id]);const count=Number((await q("event_photos").where({user_id:user.id,event_id:input.eventId}).count("* as n").first())?.n??0);if(count>=100)throw new Error("Нэг эвентэд 100 хүртэл зураг нэмнэ.");const media=await asset(q,user.id,"event",input);if(!media)throw new Error("Зураг сонгоно уу.");const used=await q("event_photos").where({media_id:media}).first();if(used)throw new Error("Энэ зураг аль хэдийн нэмэгдсэн.");const [row]=await q("event_photos").insert({event_id:input.eventId,user_id:user.id,media_id:media,caption:input.caption}).returning("id");return row.id as number;});
}
export async function deletePhoto(q:Q,user:User,id:number){const row=await q("event_photos").where({id}).first();if(!row||(row.user_id!==user.id&&user.role==="user"))throw new Error("Зургийн эрх хүрэхгүй.");await q("event_photos").where({id}).delete();}
