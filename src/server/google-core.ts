// Server only. ID tokens are verified and discarded; Google access tokens are never stored.
import {createHash,randomBytes} from "node:crypto";
import {createRemoteJWKSet,jwtVerify,type JWTVerifyGetKey} from "jose";
import {z} from "zod";
import type {Knex} from "knex";
export {safeNext} from "./strava-core";
export const TTL=600;
export const nonce=()=>randomBytes(32).toString("base64url");
export const sha256=(value:string)=>createHash("sha256").update(value).digest("hex");
export const challenge=(verifier:string)=>createHash("sha256").update(verifier).digest("base64url");
export const expiry=()=>new Date(Date.now()+TTL*1000);
export interface GoogleIdentity {subject:string;email:string;name:string}
export interface GoogleState {nonce_hash:string;code_verifier:string;redirect_uri:string;next_path:string;remember_me:boolean}
const keys=createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const Claims=z.object({sub:z.string().min(1).max(255),email:z.email().max(320),email_verified:z.literal(true),nonce:z.string().min(1),name:z.string().max(200).optional()});
export function credentials() {
  const clientId=process.env.GOOGLE_CLIENT_ID?.trim(),secret=process.env.GOOGLE_CLIENT_SECRET?.trim();
  if(!clientId?.endsWith(".apps.googleusercontent.com")||!secret)throw new Error("Google нэвтрэлтийн тохиргоо хараахан хийгдээгүй байна.");
  return {clientId,secret};
}
export function configured(){try{credentials();return true;}catch{return false;}}
export function publicCallback(value:string) {
  const url=new URL(value),host=url.hostname;
  if(url.protocol!=="https:"||url.username||url.password||url.search||url.hash||url.pathname!=="/auth/google/callback"||host==="localhost"||host.endsWith(".localhost")||host.endsWith(".internal")||host.endsWith(".local")||/^[\d.]+$/.test(host)||host.includes(":"))throw new Error("Google буцах хаягийн тохиргоог шалгана уу.");
  return url.toString();
}
export async function verifyIdentity(token:string,nonceHash:string,clientId:string,keySet:JWTVerifyGetKey=keys):Promise<GoogleIdentity> {
  try {
    const {payload}=await jwtVerify(token,keySet,{issuer:["https://accounts.google.com","accounts.google.com"],audience:clientId,algorithms:["RS256"],maxTokenAge:"10m"});
    if(payload.azp!==undefined&&payload.azp!==clientId)throw new Error("authorized party mismatch");
    const claims=Claims.parse(payload);
    if(sha256(claims.nonce)!==nonceHash)throw new Error("nonce mismatch");
    return {subject:claims.sub,email:claims.email.trim().toLowerCase(),name:claims.name?.trim()||"7K гүйгч"};
  } catch {throw new Error("Google бүртгэлийг баталгаажуулж чадсангүй. Дахин оролдоно уу.");}
}
export async function exchangeCode(code:string,state:GoogleState,request:typeof fetch=fetch):Promise<string> {
  const {clientId,secret}=credentials();
  try {
    const response=await request("https://oauth2.googleapis.com/token",{method:"POST",redirect:"error",signal:AbortSignal.timeout(12000),headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({client_id:clientId,client_secret:secret,redirect_uri:state.redirect_uri,code,code_verifier:state.code_verifier,grant_type:"authorization_code"})});
    if(!response.ok)throw new Error("exchange failed");
    const data=z.object({id_token:z.string().min(1).max(16000)}).parse(await response.json());
    return data.id_token;
  } catch {throw new Error("Google-тай холбогдож чадсангүй. Дахин оролдоно уу.");}
}
export async function claimState(q:Knex,state:string,browser:string):Promise<GoogleState|null> {
  const [row]=await q("google_oauth_states").where({state_hash:sha256(state),browser_hash:sha256(browser)}).where("expires_at",">",new Date()).delete().returning("*");
  return row??null;
}
export async function saveIdentity(q:Knex,userId:number,identity:GoogleIdentity) {
  const user=await q("users").where({id:userId}).forUpdate().first("email");
  if(!user||user.email!==identity.email)throw new Error("Google имэйл таны 7K бүртгэлтэй таарахгүй байна.");
  const owner=await q("google_accounts").where({subject:identity.subject}).first("user_id");
  if(owner&&owner.user_id!==userId)throw new Error("Google бүртгэл өөр 7K ID-тай холбогдсон байна.");
  const mine=await q("google_accounts").where({user_id:userId}).first("subject");
  if(mine&&mine.subject!==identity.subject)throw new Error("Google бүртгэл өмнө нь холбогдсон байна.");
  try {await q("google_accounts").insert({user_id:userId,subject:identity.subject,email:identity.email}).onConflict("user_id").ignore();}
  catch(error){if((error as {code?:string}).code==="23505")throw new Error("Google бүртгэл өөр 7K ID-тай холбогдсон байна.");throw error;}
}
export async function attachPendingIdentity(q:Knex,userId:number,token:string) {
  const row=await q("google_pending_signups").where({nonce_hash:sha256(token)}).where("expires_at",">",new Date()).forUpdate().first();
  if(!row)throw new Error("Google зөвшөөрлийн хугацаа дууссан байна. Дахин үргэлжлүүлнэ үү.");
  await saveIdentity(q,userId,{subject:row.subject,email:row.email,name:row.name});
  await q("google_pending_signups").where({nonce_hash:row.nonce_hash}).delete();
}
