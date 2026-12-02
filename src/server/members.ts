import {z} from "zod";
import {createServerFn} from "@tanstack/react-start";
import type {MemberProfile} from "./member-types";

const image={assetId:z.uuid().optional(),imageUrl:z.string().max(2048).optional()};
export const listMembers=createServerFn({method:"GET"}).inputValidator(z.object({q:z.string().max(120).default(""),page:z.number().int().min(1).max(10000).default(1)})).handler(async({data})=>{
  await (await import("./session")).requireUser();return (await import("./member-store")).members((await import("./db")).db(),data.q,data.page);
});
export const getMember=createServerFn({method:"GET"}).inputValidator(z.object({clubId:z.string().regex(/^7K-\d{4,10}$/)})).handler(async({data}):Promise<MemberProfile>=>{
  const user=await (await import("./session")).requireUser();return (await import("./member-store")).profile((await import("./db")).db(),user,data.clubId);
});
export const saveMemberDetails=createServerFn({method:"POST"}).inputValidator(z.object({...image,name:z.string().trim().min(1).max(200).optional(),instagramUrl:z.string().max(500),stravaUrl:z.string().max(500)})).handler(async({data})=>{
  const user=await (await import("./session")).requireUser();await (await import("./member-store")).saveDetails(user,data);
});
export const saveMedal=createServerFn({method:"POST"}).inputValidator(z.object({...image,id:z.number().int().positive().optional(),title:z.string().trim().min(1).max(200),raceName:z.string().trim().max(200),earnedOn:z.iso.date().optional(),earnedYear:z.number().int().min(1900).max(2100).optional(),distance:z.string().trim().max(60)})).handler(async({data})=>{
  const user=await (await import("./session")).requireUser();if(data.earnedYear&&data.earnedYear>Number((await import("./club")).ubDay().slice(0,4)))throw new Error("Медалийн он ирээдүйд байж болохгүй.");if(data.earnedOn&&data.earnedOn>(await import("./club")).ubDay())throw new Error("Медалийн огноо ирээдүйд байж болохгүй.");await (await import("./member-store")).saveMedal(user,data);
});
export const deleteMedal=createServerFn({method:"POST"}).inputValidator(z.object({id:z.number().int().positive()})).handler(async({data})=>{
  const user=await (await import("./session")).requireUser();await (await import("./member-store")).deleteMedal((await import("./db")).db(),user.id,data.id);
});
export const listAlbums=createServerFn({method:"GET"}).inputValidator(z.object({year:z.number().int().min(2000).max(2100).optional()})).handler(async({data})=>{
  const user=await (await import("./session")).requireUser();return (await import("./member-store")).albums((await import("./db")).db(),data.year,user);
});
export const getAlbum=createServerFn({method:"GET"}).inputValidator(z.object({eventId:z.number().int().positive(),page:z.number().int().min(1).max(10000).optional(),photoId:z.number().int().positive().optional()})).handler(async({data})=>{
  const user=await (await import("./session")).requireUser();return (await import("./member-store")).album((await import("./db")).db(),user,data.eventId,data.page,data.photoId);
});
export const addAlbumPhoto=createServerFn({method:"POST"}).inputValidator(z.object({...image,eventId:z.number().int().positive(),caption:z.string().trim().max(500)})).handler(async({data})=>{
  const user=await (await import("./session")).requireUser();return (await import("./member-store")).addPhoto(user,data);
});
export const deleteAlbumPhoto=createServerFn({method:"POST"}).inputValidator(z.object({id:z.number().int().positive()})).handler(async({data})=>{
  const user=await (await import("./session")).requireUser();await (await import("./member-store")).deletePhoto((await import("./db")).db(),user,data.id);
});
export const imageUploadsAvailable=createServerFn({method:"GET"}).handler(async()=>({available:(await import("./member-media")).configured()}));
export const uploadMemberImage=createServerFn({method:"POST"}).inputValidator((data:FormData)=>data).handler(async({data})=>{
  const user=await (await import("./session")).requireUser();return (await import("./member-media")).upload(user,data);
});
