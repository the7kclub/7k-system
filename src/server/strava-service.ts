// Server only — cookie/session work is reached only from server-function handlers.
import {getCookie,setCookie,deleteCookie,getRequestHeader,getRequestUrl} from "@tanstack/react-start/server";
import type {Knex} from "knex";
import {db} from "./db";
import {claimState,configured,credentials,exchangeCode,expiry,nonce,publicCallback,safeNext,saveIdentity,sha256,TTL,unsealTokens,type StravaIdentity} from "./strava-core";

const STATE_COOKIE="strava_oauth";
const SIGNUP_COOKIE="strava_signup";
function cookie(name:string,value:string) {
  setCookie(name,value,{path:"/",httpOnly:true,sameSite:"lax",secure:true,maxAge:TTL});
}
function callbackUri():string {
  if(process.env.STRAVA_REDIRECT_URI)return publicCallback(process.env.STRAVA_REDIRECT_URI.trim());
  // OAuth must return to the public host forwarded by the HTTPS proxy.
  const url=getRequestUrl({xForwardedHost:true});
  const protocol=getRequestHeader("x-forwarded-proto")?.split(",")[0].trim()||url.protocol.replace(":","");
  return publicCallback(`${protocol}://${url.host}/auth/strava/callback`);
}

export async function begin(userId:number|null,next?:string,remember=true):Promise<{url:string}> {
  const {clientId}=credentials(),redirect=callbackUri(),state=nonce(),browser=nonce();
  await db().transaction(async trx=>{
    await trx("strava_oauth_states").where("expires_at","<=",new Date()).delete();
    await trx("strava_pending_signups").where("expires_at","<=",new Date()).delete();
    await trx("strava_oauth_states").insert({state_hash:sha256(state),browser_hash:sha256(browser),user_id:userId,next_path:safeNext(next),remember_me:remember,expires_at:expiry()});
  });
  cookie(STATE_COOKIE,browser);
  const url=new URL("https://www.strava.com/oauth/authorize");
  url.search=new URLSearchParams({client_id:clientId,redirect_uri:redirect,response_type:"code",scope:"read",approval_prompt:userId===null?"auto":"force",state}).toString();
  return {url:url.toString()};
}

export async function pendingSignup() {
  const value=getCookie(SIGNUP_COOKIE);if(!value)return null;
  return await db()("strava_pending_signups").where({nonce_hash:sha256(value)}).where("expires_at",">",new Date())
    .first("athlete_name","remember_me") as {athlete_name:string;remember_me:boolean}|undefined ?? null;
}
export async function availability() {
  const pending=await pendingSignup();
  return {configured:configured(),pending:pending?{name:pending.athlete_name,remember:pending.remember_me}:null};
}
export async function discardSignup():Promise<void> {
  const value=getCookie(SIGNUP_COOKIE);
  if(value)await db()("strava_pending_signups").where({nonce_hash:sha256(value)}).delete();
  deleteCookie(SIGNUP_COOKIE,{path:"/"});
}

export async function finish(input:{state:string;code?:string;error?:string}) {
  const browser=getCookie(STATE_COOKIE);
  if(!browser)throw new Error("Strava зөвшөөрлийн хугацаа дууссан байна. Дахин оролдоно уу.");
  const state=await claimState(db(),input.state,browser);
  if(!state)throw new Error("Strava зөвшөөрөл хүчингүй эсвэл хугацаа дууссан байна. Дахин оролдоно уу.");
  deleteCookie(STATE_COOKIE,{path:"/"});
  if(input.error||!input.code)throw new Error("Strava холболтыг зөвшөөрөөгүй байна. Дахин оролдох боломжтой.");
  if(state.user_id!==null){
    const user=await (await import("./session")).requireUser();
    if(user.id!==state.user_id)throw new Error("Нэвтэрсэн бүртгэл өөрчлөгдсөн байна. Профайлаасаа дахин холбоно уу.");
  }
  const identity=await exchangeCode(input.code,"read");
  await (await import("./apple-service")).discardSignup();
  if(state.user_id!==null){
    await db().transaction(trx=>saveIdentity(trx,state.user_id!,identity));
    return {next:state.next_path,needsRegistration:false};
  }
  // Never match email or names: only Strava's verified athlete id signs in.
  const existing=await db()("strava_accounts").where({athlete_id:identity.athlete_id}).first("user_id");
  if(existing){
    await db().transaction(trx=>saveIdentity(trx,existing.user_id,identity));
    await (await import("./session")).startSession(existing.user_id,state.remember_me);
    await discardSignup();
    return {next:state.next_path,needsRegistration:false};
  }
  await discardSignup();
  const value=nonce();
  await db()("strava_pending_signups").insert({nonce_hash:sha256(value),...identity,remember_me:state.remember_me,expires_at:expiry()});
  cookie(SIGNUP_COOKIE,value);
  return {next:state.next_path,needsRegistration:true};
}

/** Called inside account creation's transaction, after explicit confirmation in the form. */
export async function attachPending(trx:Knex.Transaction,userId:number):Promise<void> {
  const value=getCookie(SIGNUP_COOKIE);
  if(!value)throw new Error("Strava зөвшөөрлийн хугацаа дууссан байна. Strava-аар дахин үргэлжлүүлнэ үү.");
  const row=await trx("strava_pending_signups").where({nonce_hash:sha256(value)}).where("expires_at",">",new Date()).forUpdate().first();
  if(!row)throw new Error("Strava зөвшөөрлийн хугацаа дууссан байна. Strava-аар дахин үргэлжлүүлнэ үү.");
  const identity:StravaIdentity={athlete_id:String(row.athlete_id),athlete_name:row.athlete_name,token_ciphertext:row.token_ciphertext,scope:row.scope};
  await saveIdentity(trx,userId,identity);
  await trx("strava_pending_signups").where({nonce_hash:row.nonce_hash}).delete();
}
export function clearSignupCookie() {deleteCookie(SIGNUP_COOKIE,{path:"/"});}

export async function status(userId:number) {
  const row=await db()("strava_accounts").where({user_id:userId}).first("athlete_id","athlete_name","linked_at");
  return {configured:configured(),connected:!!row,athlete:row?{id:String(row.athlete_id),name:row.athlete_name,linkedAt:new Date(row.linked_at).toISOString()}:null};
}
export async function disconnect(userId:number):Promise<void> {
  const {clientId,secret}=credentials();
  await db().transaction(async trx=>{
    const row=await trx("strava_accounts").where({user_id:userId}).forUpdate().first();
    if(!row)return;
    const tokens=unsealTokens(row.token_ciphertext,secret);
    let response:Response;
    try {
      response=await fetch("https://www.strava.com/oauth/revoke",{method:"POST",redirect:"error",signal:AbortSignal.timeout(12000),headers:{authorization:`Basic ${Buffer.from(`${clientId}:${secret}`).toString("base64")}`,"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({token:tokens.refresh_token,token_type_hint:"refresh_token"})});
    } catch {throw new Error("Strava холболтыг салгаж чадсангүй. Дахин оролдоно уу.");}
    if(!response.ok)throw new Error("Strava холболтыг салгаж чадсангүй. Дахин оролдоно уу.");
    await trx("strava_accounts").where({user_id:userId}).delete();
  });
}
