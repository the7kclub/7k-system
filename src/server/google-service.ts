import {getCookie,setCookie,deleteCookie,getRequestHeader,getRequestUrl} from "@tanstack/react-start/server";
import type {Knex} from "knex";
import {db} from "./db";
import {attachPendingIdentity,challenge,claimState,configured,credentials,exchangeCode,expiry,nonce,publicCallback,safeNext,sha256,TTL,verifyIdentity} from "./google-core";
const STATE_COOKIE="google_oauth",SIGNUP_COOKIE="google_signup";
const cookie=(name:string,value:string)=>setCookie(name,value,{path:"/",httpOnly:true,sameSite:"lax",secure:true,maxAge:TTL});
function callbackUri(){
  if(process.env.GOOGLE_REDIRECT_URI)return publicCallback(process.env.GOOGLE_REDIRECT_URI.trim());
  // OAuth must return to the public host forwarded by the HTTPS proxy.
  const url=getRequestUrl({xForwardedHost:true}),protocol=getRequestHeader("x-forwarded-proto")?.split(",")[0].trim()||url.protocol.replace(":","");
  return publicCallback(`${protocol}://${url.host}/auth/google/callback`);
}
export async function begin(next?:string,remember=true) {
  if(await (await import("./session")).currentUser())throw new Error("Google холбохын өмнө бүртгэлээсээ гарна уу.");
  const {clientId}=credentials(),state=nonce(),browser=nonce(),oidcNonce=nonce(),verifier=nonce(),redirect=callbackUri();
  await db().transaction(async trx=>{
    await trx("google_oauth_states").where("expires_at","<=",new Date()).delete();
    await trx("google_pending_signups").where("expires_at","<=",new Date()).delete();
    await trx("google_oauth_states").insert({state_hash:sha256(state),browser_hash:sha256(browser),nonce_hash:sha256(oidcNonce),code_verifier:verifier,redirect_uri:redirect,next_path:safeNext(next),remember_me:remember,expires_at:expiry()});
  });
  cookie(STATE_COOKIE,browser);
  const url=new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search=new URLSearchParams({client_id:clientId,redirect_uri:redirect,response_type:"code",scope:"openid email profile",state,nonce:oidcNonce,code_challenge:challenge(verifier),code_challenge_method:"S256",prompt:"select_account"}).toString();
  return {url:url.toString()};
}
async function pending(){
  const value=getCookie(SIGNUP_COOKIE);if(!value)return null;
  return await db()("google_pending_signups").where({nonce_hash:sha256(value)}).where("expires_at",">",new Date()).first()??null;
}
export async function availability(){
  const row=await pending(),exists=row?!!await db()("users").where({email:row.email}).first("id"):false;
  return {configured:configured(),pending:row?{name:row.name,email:row.email,remember:row.remember_me,existing:exists}:null};
}
export function clearSignupCookie(){deleteCookie(SIGNUP_COOKIE,{path:"/"});}
export async function discardSignup(){const value=getCookie(SIGNUP_COOKIE);if(value)await db()("google_pending_signups").where({nonce_hash:sha256(value)}).delete();clearSignupCookie();}
export async function finish(input:{state:string;code?:string;error?:string}) {
  const browser=getCookie(STATE_COOKIE);if(!browser)throw new Error("Google зөвшөөрлийн хугацаа дууссан байна. Дахин оролдоно уу.");
  const state=await claimState(db(),input.state,browser);if(!state)throw new Error("Google зөвшөөрөл хүчингүй эсвэл хугацаа дууссан байна.");
  deleteCookie(STATE_COOKIE,{path:"/"});
  if(input.error||!input.code)throw new Error("Google нэвтрэлтийг зөвшөөрөөгүй байна. Дахин оролдож болно.");
  if(await (await import("./session")).currentUser())throw new Error("Google нэвтрэх үед бүртгэл өөрчлөгдсөн байна. Дахин оролдоно уу.");
  const {clientId}=credentials(),identity=await verifyIdentity(await exchangeCode(input.code,state),state.nonce_hash,clientId);
  await (await import("./apple-service")).discardSignup();
  const existing=await db()("google_accounts").where({subject:identity.subject}).first("user_id");
  if(existing){
    await (await import("./session")).startSession(existing.user_id,state.remember_me);
    await discardSignup();await (await import("./strava-service")).discardSignup();
    return {next:state.next_path,needsRegistration:false,needsPassword:false};
  }
  await discardSignup();await (await import("./strava-service")).discardSignup();
  const value=nonce();await db()("google_pending_signups").insert({nonce_hash:sha256(value),...identity,remember_me:state.remember_me,expires_at:expiry()});cookie(SIGNUP_COOKIE,value);
  const hasAccount=!!await db()("users").where({email:identity.email}).first("id");
  return {next:state.next_path,needsRegistration:!hasAccount,needsPassword:hasAccount};
}
export async function attachPending(q:Knex.Transaction,userId:number){
  const token=getCookie(SIGNUP_COOKIE);if(!token)throw new Error("Google зөвшөөрлийн хугацаа дууссан байна. Дахин үргэлжлүүлнэ үү.");
  await attachPendingIdentity(q,userId,token);
}
