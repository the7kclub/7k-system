import test from "node:test";
import assert from "node:assert/strict";
import {createLocalJWKSet,exportJWK,generateKeyPair,SignJWT} from "jose";
import {attachPendingIdentity,challenge,claimState,exchangeCode,expiry,nonce,publicCallback,saveIdentity,sha256,verifyIdentity} from "./google-core";
import {db} from "./db";
import {nextClubNo} from "./club";
const clientId="7k-test.apps.googleusercontent.com",oidcNonce=nonce();
const pair=await generateKeyPair("RS256"),jwk=await exportJWK(pair.publicKey),keySet=createLocalJWKSet({keys:[{...jwk,kid:"7k-test",use:"sig",alg:"RS256"}]});
async function token(changes:Record<string,unknown>={}){return new SignJWT({sub:"google-test-subject",email:"runner@test.invalid",email_verified:true,nonce:oidcNonce,name:"Тест гүйгч",...changes}).setProtectedHeader({alg:"RS256",kid:"7k-test"}).setIssuedAt().setExpirationTime("5m").setIssuer("https://accounts.google.com").setAudience(clientId).sign(pair.privateKey);}
test("Google identity requires Google's signature, issuer, audience, expiry, nonce and verified email",async()=>{
 const valid=await token();assert.equal((await verifyIdentity(valid,sha256(oidcNonce),clientId,keySet)).subject,"google-test-subject");
 await assert.rejects(verifyIdentity(valid,sha256(nonce()),clientId,keySet));
 await assert.rejects(verifyIdentity(valid,sha256(oidcNonce),"another-client",keySet));
 await assert.rejects(verifyIdentity(await token({azp:"another-client"}),sha256(oidcNonce),clientId,keySet));
 await assert.rejects(verifyIdentity(await token({email_verified:false}),sha256(oidcNonce),clientId,keySet));
 await assert.rejects(verifyIdentity(await token({email:"invalid"}),sha256(oidcNonce),clientId,keySet));
 const expired=await new SignJWT({sub:"id",nonce:oidcNonce,email:"runner@test.invalid",email_verified:true}).setProtectedHeader({alg:"RS256",kid:"7k-test"}).setIssuer("https://accounts.google.com").setAudience(clientId).setIssuedAt().setExpirationTime(Math.floor(Date.now()/1000)-60).sign(pair.privateKey);
 await assert.rejects(verifyIdentity(expired,sha256(oidcNonce),clientId,keySet));
 const wrongIssuer=await new SignJWT({sub:"id",nonce:oidcNonce,email:"runner@test.invalid",email_verified:true}).setProtectedHeader({alg:"RS256",kid:"7k-test"}).setIssuer("https://untrusted.example").setAudience(clientId).setIssuedAt().setExpirationTime("5m").sign(pair.privateKey);
 await assert.rejects(verifyIdentity(wrongIssuer,sha256(oidcNonce),clientId,keySet));
 const other=await generateKeyPair("RS256"),untrusted=createLocalJWKSet({keys:[{...await exportJWK(other.publicKey),kid:"7k-test"}]});
 await assert.rejects(verifyIdentity(valid,sha256(oidcNonce),clientId,untrusted));
});
test("Google token exchange uses PKCE and the fixed endpoint, without exposing provider errors",async()=>{
 const oldId=process.env.GOOGLE_CLIENT_ID,oldSecret=process.env.GOOGLE_CLIENT_SECRET;process.env.GOOGLE_CLIENT_ID=clientId;process.env.GOOGLE_CLIENT_SECRET=nonce();
 try {
  const state={nonce_hash:sha256(oidcNonce),code_verifier:nonce(),redirect_uri:"https://club.example/auth/google/callback",next_path:"/profile",remember_me:true};
  const request:typeof fetch=async(url,init)=>{assert.equal(url,"https://oauth2.googleapis.com/token");assert.equal(init?.redirect,"error");const params=init?.body as URLSearchParams;assert.equal(params.get("code_verifier"),state.code_verifier);assert.equal(params.get("redirect_uri"),state.redirect_uri);return Response.json({id_token:"test-token"});};
  assert.equal(await exchangeCode("test-code",state,request),"test-token");
  await assert.rejects(exchangeCode("test",state,async()=>new Response("private provider details",{status:400})),e=>e instanceof Error&&!e.message.includes("private"));
  assert.notEqual(challenge(state.code_verifier),state.code_verifier);
  assert.equal(publicCallback(state.redirect_uri),state.redirect_uri);
  for(const url of ["http://club.example/auth/google/callback","https://club.example/other","https://club.example/auth/google/callback?x=1"])assert.throws(()=>publicCallback(url));
 }finally {if(oldId===undefined)delete process.env.GOOGLE_CLIENT_ID;else process.env.GOOGLE_CLIENT_ID=oldId;if(oldSecret===undefined)delete process.env.GOOGLE_CLIENT_SECRET;else process.env.GOOGLE_CLIENT_SECRET=oldSecret;}
});
test("Google state is browser-bound and single-use; linking requires a matching local account and consumes pending proof",async()=>{
 const rollback=new Error("rollback fixtures");
 try{await db().transaction(async q=>{
  const state=nonce(),browser=nonce(),values={browser_hash:sha256(browser),nonce_hash:sha256(oidcNonce),code_verifier:nonce(),redirect_uri:"https://club.example/auth/google/callback",next_path:"/profile",remember_me:true};
  await q("google_oauth_states").insert({state_hash:sha256(state),...values,expires_at:expiry()});
  assert.equal(await claimState(q,state,nonce()),null);assert.equal((await claimState(q,state,browser))?.next_path,"/profile");assert.equal(await claimState(q,state,browser),null);
  const expired=nonce();await q("google_oauth_states").insert({state_hash:sha256(expired),...values,expires_at:new Date(Date.now()-1000)});assert.equal(await claimState(q,expired,browser),null);
  const users=[];for(let i=0;i<2;i++){const [u]=await q("users").insert({email:`google-${nonce()}@test.invalid`,name:"Тест гүйгч",password_hash:"disabled",role:"user",club_no:await nextClubNo(q)}).returning(["id","email"]);users.push(u);}
  const identity={subject:nonce(),email:users[0].email,name:"Тест гүйгч"};await saveIdentity(q,users[0].id,identity);await saveIdentity(q,users[0].id,identity);
  await assert.rejects(saveIdentity(q,users[1].id,identity),/таарахгүй/);
  await assert.rejects(saveIdentity(q,users[1].id,{...identity,email:users[1].email}),/өөр 7K ID/);
  await assert.rejects(saveIdentity(q,users[0].id,{...identity,subject:nonce()}),/өмнө нь/);
  const proof=nonce();await q("google_pending_signups").insert({nonce_hash:sha256(proof),...identity,remember_me:true,expires_at:expiry()});
  await assert.rejects(attachPendingIdentity(q,users[1].id,proof),/таарахгүй/);
  await attachPendingIdentity(q,users[0].id,proof);await assert.rejects(attachPendingIdentity(q,users[0].id,proof),/хугацаа дууссан/);
  const stale=nonce();await q("google_pending_signups").insert({nonce_hash:sha256(stale),...identity,remember_me:true,expires_at:new Date(Date.now()-1000)});await assert.rejects(attachPendingIdentity(q,users[0].id,stale),/хугацаа дууссан/);
  throw rollback;
 });}catch(error){if(error!==rollback)throw error;}
});
test.after(async()=>{await db().destroy();});
