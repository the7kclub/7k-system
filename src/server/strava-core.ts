// Server only. OAuth credentials and provider tokens never reach a page.
import {createCipheriv,createDecipheriv,createHash,hkdfSync,randomBytes} from "node:crypto";
import {z} from "zod";
import type {Knex} from "knex";

export const sha256=(text:string)=>createHash("sha256").update(text).digest("hex");
export const nonce=()=>randomBytes(32).toString("base64url");
export const TTL=10*60;
export const expiry=()=>new Date(Date.now()+TTL*1000);
export interface Tokens {access_token:string;refresh_token:string;expires_at:number}
export interface StravaIdentity {athlete_id:string;athlete_name:string;token_ciphertext:string;scope:string}
export interface OAuthState {state_hash:string;browser_hash:string;user_id:number|null;next_path:string;remember_me:boolean;expires_at:Date}

export function safeNext(value?:string):string {
  if(!value||value.length>2048||!value.startsWith("/"))return "/profile";
  try {
    const decoded=decodeURIComponent(value);
    if(decoded.startsWith("//")||/[\\\x00-\x1f]/.test(decoded))return "/profile";
    const url=new URL(value,"https://7k.invalid");
    if(url.origin!=="https://7k.invalid"||url.pathname.startsWith("/auth/")||url.pathname==="/login")return "/profile";
    return url.pathname+url.search+url.hash;
  } catch {return "/profile";}
}

function encryptionKey(secret:string) {return Buffer.from(hkdfSync("sha256",secret,"7k-strava-v1","provider-token-storage",32));}
export function sealTokens(tokens:Tokens,secret:string):string {
  const iv=randomBytes(12),cipher=createCipheriv("aes-256-gcm",encryptionKey(secret),iv);
  cipher.setAAD(Buffer.from("7k/strava/v1"));
  const encrypted=Buffer.concat([cipher.update(JSON.stringify(tokens),"utf8"),cipher.final()]);
  return ["v1",iv.toString("base64url"),cipher.getAuthTag().toString("base64url"),encrypted.toString("base64url")].join(".");
}
export function unsealTokens(value:string,secret:string):Tokens {
  const [version,iv,tag,data,...extra]=value.split(".");
  if(version!=="v1"||!iv||!tag||!data||extra.length)throw new Error("Strava-гаа дахин холбоно уу.");
  try {
    const decipher=createDecipheriv("aes-256-gcm",encryptionKey(secret),Buffer.from(iv,"base64url"));
    decipher.setAAD(Buffer.from("7k/strava/v1"));decipher.setAuthTag(Buffer.from(tag,"base64url"));
    return TokenData.parse(JSON.parse(Buffer.concat([decipher.update(Buffer.from(data,"base64url")),decipher.final()]).toString("utf8")));
  } catch {throw new Error("Strava-гаа дахин холбоно уу.");}
}
const TokenData=z.object({access_token:z.string().min(1).max(4096),refresh_token:z.string().min(1).max(4096),expires_at:z.number().int().positive()});
const ResponseData=TokenData.extend({athlete:z.object({id:z.number().int().positive().max(Number.MAX_SAFE_INTEGER),firstname:z.string().max(100).nullable().optional(),lastname:z.string().max(100).nullable().optional()})});

export function identityFromResponse(value:unknown,secret:string,scope:string):StravaIdentity {
  const parsed=ResponseData.safeParse(value);
  if(!parsed.success)throw new Error("Strava бүртгэлийг баталгаажуулж чадсангүй. Дахин оролдоно уу.");
  const {athlete,...tokens}=parsed.data;
  return {athlete_id:String(athlete.id),athlete_name:[athlete.firstname,athlete.lastname].filter(Boolean).join(" ").trim()||"Strava гүйгч",token_ciphertext:sealTokens(tokens,secret),scope};
}
export function credentials() {
  const clientId=process.env.STRAVA_CLIENT_ID?.trim(),secret=process.env.STRAVA_CLIENT_SECRET?.trim();
  if(!clientId||!/^\d+$/.test(clientId)||!secret)throw new Error("Strava холболтын тохиргоо хараахан хийгдээгүй байна.");
  return {clientId,secret};
}
export function configured():boolean {try {credentials();return true;}catch{return false;}}

export function publicCallback(value:string):string {
  const url=new URL(value);
  if(url.protocol!=="https:"||url.username||url.password||url.search||url.hash||url.pathname!=="/auth/strava/callback"||url.hostname==="localhost"||url.hostname.endsWith(".internal")||/^[\d.]+$/.test(url.hostname)||url.hostname.includes(":"))throw new Error("Strava буцах хаягийн тохиргоог шалгана уу.");
  return url.toString();
}

/** Both the random state and its browser cookie must match; one successful claim consumes it. */
export async function claimState(q:Knex,state:string,browser:string):Promise<OAuthState|null> {
  const [row]=await q<OAuthState>("strava_oauth_states").where({state_hash:sha256(state),browser_hash:sha256(browser)}).where("expires_at",">",new Date()).delete().returning("*");
  return row??null;
}

/** Unique user and athlete constraints prevent accidental account merges. */
export async function saveIdentity(trx:Knex.Transaction,userId:number,identity:StravaIdentity):Promise<void> {
  await trx("users").where({id:userId}).forUpdate().first("id");
  const existing=await trx("strava_accounts").where({athlete_id:identity.athlete_id}).first("user_id");
  if(existing&&existing.user_id!==userId)throw new Error("Энэ Strava бүртгэл өөр 7K ID-тай холбогдсон байна.");
  const mine=await trx("strava_accounts").where({user_id:userId}).first("athlete_id");
  if(mine&&String(mine.athlete_id)!==identity.athlete_id)throw new Error("Өмнөх Strava холболтоо эхлээд салгана уу.");
  try {
    await trx("strava_accounts").insert({user_id:userId,...identity})
      .onConflict("user_id").merge({...identity,updated_at:new Date()});
  } catch(error) {
    if((error as {code?:string}).code==="23505")throw new Error("Энэ Strava бүртгэл өөр 7K ID-тай холбогдсон байна.");
    throw error;
  }
}

export async function exchangeCode(code:string,scope:string,request:typeof fetch=fetch):Promise<StravaIdentity> {
  const {clientId,secret}=credentials();
  let response:Response;
  try {response=await request("https://www.strava.com/oauth/token",{method:"POST",redirect:"error",signal:AbortSignal.timeout(12000),headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({client_id:clientId,client_secret:secret,code,grant_type:"authorization_code"})});}
  catch {throw new Error("Strava-тай холбогдож чадсангүй. Дахин оролдоно уу.");}
  if(!response.ok)throw new Error("Strava зөвшөөрөл хүчингүй болсон байна. Дахин холбоно уу.");
  let payload:unknown;try{payload=await response.json();}catch{throw new Error("Strava бүртгэлийг баталгаажуулж чадсангүй.");}
  return identityFromResponse(payload,secret,scope);
}
