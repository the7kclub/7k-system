import {getCookie,setCookie,deleteCookie,getRequestHeader,getRequestUrl} from "@tanstack/react-start/server";
import type {Knex} from "knex";
import {db} from "./db";
import {attachPendingIdentity,claimState,configured,credentials,exchangeCode,expiry,nonce,publicCallback,safeNext,sha256,TTL,verifyIdentity} from "./apple-core";
const STATE_COOKIE="apple_oauth",SIGNUP_COOKIE="apple_signup";
const cookie=(name:string,value:string)=>setCookie(name,value,{path:"/",httpOnly:true,sameSite:"lax",secure:true,maxAge:TTL});
function callbackUri(){
  if(process.env.APPLE_REDIRECT_URI)return publicCallback(process.env.APPLE_REDIRECT_URI.trim());
  const url=getRequestUrl({xForwardedHost:true}),protocol=getRequestHeader("x-forwarded-proto")?.split(",")[0].trim()||url.protocol.replace(":","");
  return publicCallback(`${protocol}://${url.host}/auth/apple/callback`);
}
export async function begin(next?:string,remember=true){
  if(await (await import("./session")).currentUser())throw new Error("Apple холбохын өмнө бүртгэлээсээ гарна уу.");
  const {clientId}=credentials(),state=nonce(),browser=nonce(),oidcNonce=nonce(),redirect=callbackUri();
  await db().transaction(async q=>{
    await q("apple_oauth_states").where("expires_at","<=",new Date()).delete();await q("apple_pending_signups").where("expires_at","<=",new Date()).delete();
    await q("apple_oauth_states").insert({state_hash:sha256(state),browser_hash:sha256(browser),nonce_hash:sha256(oidcNonce),redirect_uri:redirect,next_path:safeNext(next),remember_me:remember,expires_at:expiry()});
  });
  cookie(STATE_COOKIE,browser);
  // Identity only: no name/email scopes, so Apple can return the code by GET.
  // 7K collects its own account details after validating the signed Apple subject.
  const url=new URL("https://appleid.apple.com/auth/authorize");url.search=new URLSearchParams({client_id:clientId,redirect_uri:redirect,response_type:"code",response_mode:"query",state,nonce:oidcNonce}).toString();
  return {url:url.toString()};
}
export async function availability(){
  const value=getCookie(SIGNUP_COOKIE),row=value?await db()("apple_pending_signups").where({nonce_hash:sha256(value)}).where("expires_at",">",new Date()).first():null;
  return {configured:configured(),pending:row?{emailHint:row.email_hint as string|null,remember:row.remember_me as boolean}:null};
}
export function clearSignupCookie(){deleteCookie(SIGNUP_COOKIE,{path:"/"});}
export async function discardSignup(){const value=getCookie(SIGNUP_COOKIE);if(value)await db()("apple_pending_signups").where({nonce_hash:sha256(value)}).delete();clearSignupCookie();}
export async function finish(input:{state:string;code?:string;error?:string}){
  const browser=getCookie(STATE_COOKIE);if(!browser)throw new Error("Apple зөвшөөрлийн хугацаа дууссан байна. Дахин оролдоно уу.");
  const state=await claimState(db(),input.state,browser);if(!state)throw new Error("Apple зөвшөөрөл хүчингүй эсвэл хугацаа дууссан байна.");deleteCookie(STATE_COOKIE,{path:"/"});
  if(input.error||!input.code)throw new Error("Apple нэвтрэлтийг зөвшөөрөөгүй байна. Дахин оролдож болно.");
  if(await (await import("./session")).currentUser())throw new Error("Apple нэвтрэх үед бүртгэл өөрчлөгдсөн байна. Дахин оролдоно уу.");
  const identity=await verifyIdentity(await exchangeCode(input.code,state),state.nonce_hash,credentials().clientId);
  const existing=await db()("apple_accounts").where({subject:identity.subject}).first("user_id");
  await discardSignup();await (await import("./google-service")).discardSignup();await (await import("./strava-service")).discardSignup();
  if(existing){await (await import("./session")).startSession(existing.user_id,state.remember_me);return {next:state.next_path,needsRegistration:false};}
  const value=nonce();await db()("apple_pending_signups").insert({nonce_hash:sha256(value),subject:identity.subject,email_hint:identity.emailHint,remember_me:state.remember_me,expires_at:expiry()});cookie(SIGNUP_COOKIE,value);
  return {next:state.next_path,needsRegistration:true};
}
export async function attachPending(q:Knex.Transaction,userId:number){
  const value=getCookie(SIGNUP_COOKIE);if(!value)throw new Error("Apple зөвшөөрлийн хугацаа дууссан байна. Дахин үргэлжлүүлнэ үү.");await attachPendingIdentity(q,userId,value);
}
