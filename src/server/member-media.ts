import {randomUUID} from "node:crypto";
import {db} from "./db";
import {currentUser} from "./session";
import type {User} from "./types";
export const configured=()=>!!(process.env.FILES_URL&&process.env.FILES_APP&&process.env.FILES_KEY);
const storage=()=>{if(!configured())throw new Error("Файлаас зураг оруулах боломж одоогоор идэвхгүй. HTTPS холбоос ашиглана уу.");return {base:process.env.FILES_URL!.replace(/\/$/,"")+"/api/v1",app:process.env.FILES_APP!,headers:{Authorization:`App ${process.env.FILES_KEY!}`}};};
export function imageMime(bytes:Uint8Array):string{
  if(bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff)return "image/jpeg";
  if([137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n))return "image/png";
  if(Buffer.from(bytes.subarray(0,4)).toString()==="RIFF"&&Buffer.from(bytes.subarray(8,12)).toString()==="WEBP")return "image/webp";
  throw new Error("JPG, PNG эсвэл WebP зураг сонгоно уу.");
}
export async function upload(user:User,data:FormData){
  const s=storage(),file=data.get("file"),purpose=data.get("purpose");
  if(!(file instanceof File)||file.size===0||file.size>8*1024*1024)throw new Error("Зураг 8 МБ-аас бага байх ёстой.");
  if(!["avatar","medal","event"].includes(String(purpose)))throw new Error("Зургийн төрөл буруу.");
  const bytes=new Uint8Array(await file.arrayBuffer()),mime=imageMime(bytes),id=randomUUID();
  const count=Number((await db()("club_media").where({user_id:user.id}).where("created_at",">",new Date(Date.now()-86400000)).count("* as n").first())?.n??0);
  if(count>=150)throw new Error("Өнөөдрийн зураг оруулах хязгаарт хүрсэн байна.");
  const form=new FormData();form.append("file",new Blob([bytes],{type:mime}),`${id}.${mime==="image/jpeg"?"jpg":mime.split("/")[1]}`);form.append("folder",`members/${user.id}/${purpose}`);
  const response=await fetch(`${s.base}/${encodeURIComponent(s.app)}/upload`,{method:"POST",headers:s.headers,body:form,signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw new Error("Зураг хадгалж чадсангүй. Дахин оролдоно уу.");
  const result=await response.json();if(typeof result.path!=="string"||result.path.includes(".."))throw new Error("Зураг хадгалж чадсангүй. Дахин оролдоно уу.");
  await db()("club_media").insert({id,user_id:user.id,purpose,storage_path:result.path,mime_type:mime});return {assetId:id,imageUrl:`/media/${id}`};
}
export async function read(id:string):Promise<Response>{
  const user=await currentUser();
  if(!/^[\da-f-]{36}$/i.test(id))return new Response(null,{status:404});
  const m=await db()("club_media").where({id}).first();if(!m?.storage_path)return new Response(null,{status:404});
  const covers=await db()("events").where({cover_url:`/media/${id}`,published:true}).select("experience");
  const publicCover=covers.some(e=>(e.experience?.visibility??"public")!=="members"||!!user);
  if(!user&&!publicCover)return new Response(null,{status:401,headers:{"Cache-Control":"no-store"}});
  const event=await db()("event_photos as p").join("events as e","e.id","p.event_id").where({"p.media_id":id,"p.published":true,"e.published":true}).select("e.*").first();
  const visible=publicCover||!!user&&(m.user_id===user.id||user.role!=="user"||!!await db()("member_details").where({avatar_media_id:id}).first()||!!await db()("member_medals").where({media_id:id}).first()||!!event&&await(await import("./event-access")).canSeeAlbum(db(),event,user));
  if(!visible)return new Response(null,{status:404});
  const s=storage(),r=await fetch(`${s.base}/${encodeURIComponent(s.app)}/${m.storage_path.split("/").map(encodeURIComponent).join("/")}`,{headers:s.headers,signal:AbortSignal.timeout(20000)});
  if(!r.ok)return new Response(null,{status:404});
  return new Response(r.body,{headers:{"Content-Type":m.mime_type,"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
}
