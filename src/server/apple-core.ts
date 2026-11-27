// Server only. Apple authenticates the subject; 7K owns the account and password.
import {createPrivateKey} from "node:crypto";
import {createRemoteJWKSet,importPKCS8,jwtVerify,SignJWT,type JWTVerifyGetKey} from "jose";
import {z} from "zod";
import type {Knex} from "knex";
export {nonce,sha256,expiry,TTL} from "./google-core";
export {safeNext} from "./strava-core";
import {sha256} from "./google-core";
export interface AppleIdentity {subject:string;emailHint:string|null}
export interface AppleState {nonce_hash:string;redirect_uri:string;next_path:string;remember_me:boolean}
const keys=createRemoteJWKSet(new URL("https://appleid.apple.com/auth/keys"));
const Claims=z.object({sub:z.string().min(1).max(255),nonce:z.string().min(1),email:z.email().max(320).optional(),email_verified:z.union([z.boolean(),z.string()]).optional()});
export function credentials(){
  const clientId=process.env.APPLE_CLIENT_ID?.trim(),teamId=process.env.APPLE_TEAM_ID?.trim(),keyId=process.env.APPLE_KEY_ID?.trim(),privateKey=process.env.APPLE_PRIVATE_KEY?.trim().replace(/\\n/g,"\n");
  if(!clientId||clientId.length>255||!teamId||!/^[A-Z0-9]{10}$/.test(teamId)||!keyId||!/^[A-Z0-9]{10}$/.test(keyId)||!privateKey)throw new Error("Apple нэвтрэлтийн тохиргоо хараахан хийгдээгүй байна.");
  try{const key=createPrivateKey(privateKey);if(key.asymmetricKeyType!=="ec"||key.asymmetricKeyDetails?.namedCurve!=="prime256v1")throw new Error("invalid key");}
  catch{throw new Error("Apple нэвтрэлтийн түлхүүрийн тохиргоог шалгана уу.");}
  return {clientId,teamId,keyId,privateKey};
}
export function configured(){try{credentials();return true;}catch{return false;}}
export function publicCallback(value:string){
  const url=new URL(value),host=url.hostname;
  if(url.protocol!=="https:"||url.username||url.password||url.search||url.hash||url.pathname!=="/auth/apple/callback"||host==="localhost"||host.endsWith(".localhost")||host.endsWith(".internal")||host.endsWith(".local")||/^[\d.]+$/.test(host)||host.includes(":"))throw new Error("Apple буцах хаягийн тохиргоог шалгана уу.");
  return url.toString();
}
export async function clientSecret(){
  const {clientId,teamId,keyId,privateKey}=credentials();
  return new SignJWT({}).setProtectedHeader({alg:"ES256",kid:keyId}).setIssuer(teamId).setSubject(clientId).setAudience("https://appleid.apple.com").setIssuedAt().setExpirationTime("10m").sign(await importPKCS8(privateKey,"ES256"));
}
export async function verifyIdentity(token:string,nonceHash:string,clientId:string,keySet:JWTVerifyGetKey=keys):Promise<AppleIdentity>{
  try{
    const {payload}=await jwtVerify(token,keySet,{issuer:"https://appleid.apple.com",audience:clientId,algorithms:["RS256"],maxTokenAge:"10m"});
    const claims=Claims.parse(payload);if(sha256(claims.nonce)!==nonceHash)throw new Error("nonce mismatch");
    return {subject:claims.sub,emailHint:claims.email&&(claims.email_verified===true||claims.email_verified==="true")?claims.email.trim().toLowerCase():null};
  }catch{throw new Error("Apple бүртгэлийг баталгаажуулж чадсангүй. Дахин оролдоно уу.");}
}
export async function exchangeCode(code:string,state:AppleState,request:typeof fetch=fetch):Promise<string>{
  const {clientId}=credentials();
  try{
    const response=await request("https://appleid.apple.com/auth/token",{method:"POST",redirect:"error",signal:AbortSignal.timeout(12000),headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({client_id:clientId,client_secret:await clientSecret(),code,redirect_uri:state.redirect_uri,grant_type:"authorization_code"})});
    if(!response.ok)throw new Error("exchange failed");
    return z.object({id_token:z.string().min(1).max(16000)}).parse(await response.json()).id_token;
  }catch{throw new Error("Apple-тай холбогдож чадсангүй. Дахин оролдоно уу.");}
}
export async function claimState(q:Knex,state:string,browser:string):Promise<AppleState|null>{
  const [row]=await q("apple_oauth_states").where({state_hash:sha256(state),browser_hash:sha256(browser)}).where("expires_at",">",new Date()).delete().returning("*");return row??null;
}
export async function saveIdentity(q:Knex,userId:number,subject:string){
  const user=await q("users").where({id:userId}).forUpdate().first("id");if(!user)throw new Error("Apple холбох 7K бүртгэл олдсонгүй.");
  const owner=await q("apple_accounts").where({subject}).first("user_id");if(owner&&owner.user_id!==userId)throw new Error("Apple бүртгэл өөр 7K ID-тай холбогдсон байна.");
  const mine=await q("apple_accounts").where({user_id:userId}).first("subject");if(mine&&mine.subject!==subject)throw new Error("Apple бүртгэл өмнө нь холбогдсон байна.");
  try{await q("apple_accounts").insert({user_id:userId,subject}).onConflict("user_id").ignore();}
  catch(error){if((error as {code?:string}).code==="23505")throw new Error("Apple бүртгэл өөр 7K ID-тай холбогдсон байна.");throw error;}
}
export async function attachPendingIdentity(q:Knex,userId:number,token:string){
  const row=await q("apple_pending_signups").where({nonce_hash:sha256(token)}).where("expires_at",">",new Date()).forUpdate().first();
  if(!row)throw new Error("Apple зөвшөөрлийн хугацаа дууссан байна. Дахин үргэлжлүүлнэ үү.");
  await saveIdentity(q,userId,row.subject);await q("apple_pending_signups").where({nonce_hash:row.nonce_hash}).delete();
}
