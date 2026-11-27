import test from "node:test";
import assert from "node:assert/strict";
import {createLocalJWKSet,exportJWK,exportPKCS8,generateKeyPair,jwtVerify,SignJWT} from "jose";
import {attachPendingIdentity,claimState,clientSecret,configured,exchangeCode,expiry,nonce,publicCallback,saveIdentity,sha256,verifyIdentity} from "./apple-core";
import {db} from "./db";
import {nextClubNo} from "./club";
const clientId="club.7k.test",oidcNonce=nonce(),pair=await generateKeyPair("RS256"),keySet=createLocalJWKSet({keys:[{...await exportJWK(pair.publicKey),kid:"test-apple",alg:"RS256",use:"sig"}]});
async function token(overrides:Record<string,unknown>={},issuer="https://appleid.apple.com",expires:number|string="5m"){
 return new SignJWT({sub:"apple-test-subject",nonce:oidcNonce,...overrides}).setProtectedHeader({alg:"RS256",kid:"test-apple"}).setIssuedAt().setExpirationTime(expires).setIssuer(issuer).setAudience(clientId).sign(pair.privateKey);
}
test("Apple identity verifies signature, issuer, audience, time and nonce, including an identity without email",async()=>{
 const valid=await token();assert.deepEqual(await verifyIdentity(valid,sha256(oidcNonce),clientId,keySet),{subject:"apple-test-subject",emailHint:null});
 assert.equal((await verifyIdentity(await token({email:"relay@test.invalid",email_verified:"true"}),sha256(oidcNonce),clientId,keySet)).emailHint,"relay@test.invalid");
 assert.equal((await verifyIdentity(await token({email:"unverified@test.invalid",email_verified:false}),sha256(oidcNonce),clientId,keySet)).emailHint,null);
 await assert.rejects(verifyIdentity(valid,sha256(nonce()),clientId,keySet));await assert.rejects(verifyIdentity(valid,sha256(oidcNonce),"wrong-client",keySet));
 await assert.rejects(verifyIdentity(await token({},"https://untrusted.example"),sha256(oidcNonce),clientId,keySet));
 await assert.rejects(verifyIdentity(await token({},"https://appleid.apple.com",Math.floor(Date.now()/1000)-30),sha256(oidcNonce),clientId,keySet));
 const other=await generateKeyPair("RS256"),wrongKeys=createLocalJWKSet({keys:[{...await exportJWK(other.publicKey),kid:"test-apple"}]});await assert.rejects(verifyIdentity(valid,sha256(oidcNonce),clientId,wrongKeys));
});
test("Apple client authentication is a short-lived ES256 assertion and exchange uses only Apple's token endpoint",async()=>{
 const names=["APPLE_CLIENT_ID","APPLE_TEAM_ID","APPLE_KEY_ID","APPLE_PRIVATE_KEY"],previous=names.map(n=>process.env[n]);
 const ec=await generateKeyPair("ES256",{extractable:true});Object.assign(process.env,{APPLE_CLIENT_ID:clientId,APPLE_TEAM_ID:"TESTTEAM01",APPLE_KEY_ID:"TESTKEY001",APPLE_PRIVATE_KEY:await exportPKCS8(ec.privateKey)});
 try{
  assert(configured());const assertion=await clientSecret();const {payload,protectedHeader}=await jwtVerify(assertion,ec.publicKey,{issuer:"TESTTEAM01",audience:"https://appleid.apple.com",subject:clientId,algorithms:["ES256"]});assert.equal(protectedHeader.kid,"TESTKEY001");assert.equal(payload.exp!-payload.iat!,600);
  const state={nonce_hash:sha256(oidcNonce),redirect_uri:"https://club.example/auth/apple/callback",next_path:"/profile",remember_me:true};
  const request:typeof fetch=async(url,init)=>{assert.equal(url,"https://appleid.apple.com/auth/token");assert.equal(init?.redirect,"error");const params=init?.body as URLSearchParams;assert.equal(params.get("redirect_uri"),state.redirect_uri);assert.equal(params.get("grant_type"),"authorization_code");await jwtVerify(params.get("client_secret")!,ec.publicKey,{issuer:"TESTTEAM01",subject:clientId});return Response.json({id_token:"test-id-token"});};
  assert.equal(await exchangeCode("test-code",state,request),"test-id-token");await assert.rejects(exchangeCode("test",state,async()=>new Response("private provider details",{status:400})),e=>e instanceof Error&&!e.message.includes("private"));
  process.env.APPLE_PRIVATE_KEY="invalid-key";assert.equal(configured(),false);
 }finally{names.forEach((name,i)=>{if(previous[i]===undefined)delete process.env[name];else process.env[name]=previous[i];});}
});
test("Apple callback only accepts a public HTTPS callback path",()=>{
 assert.equal(publicCallback("https://club.example/auth/apple/callback"),"https://club.example/auth/apple/callback");
 for(const value of ["http://club.example/auth/apple/callback","https://club.example/other","https://club.example/auth/apple/callback?code=bad"])assert.throws(()=>publicCallback(value));
});
test("Apple state and pending proof expire and are consumed once; a subject cannot be moved between 7K users",async()=>{
 const rollback=new Error("rollback fixtures");try{await db().transaction(async q=>{
  const state=nonce(),browser=nonce(),values={browser_hash:sha256(browser),nonce_hash:sha256(oidcNonce),redirect_uri:"https://club.example/auth/apple/callback",next_path:"/calendar",remember_me:false};
  await q("apple_oauth_states").insert({state_hash:sha256(state),...values,expires_at:expiry()});assert.equal(await claimState(q,state,nonce()),null);assert.equal((await claimState(q,state,browser))?.remember_me,false);assert.equal(await claimState(q,state,browser),null);
  const stale=nonce();await q("apple_oauth_states").insert({state_hash:sha256(stale),...values,expires_at:new Date(Date.now()-1000)});assert.equal(await claimState(q,stale,browser),null);
  const users=[];for(let i=0;i<2;i++){const [u]=await q("users").insert({email:`apple-${nonce()}@test.invalid`,name:"Тест гүйгч",password_hash:"disabled",role:"user",club_no:await nextClubNo(q)}).returning("id");users.push(u.id);}
  const subject=nonce();await saveIdentity(q,users[0],subject);await saveIdentity(q,users[0],subject);await assert.rejects(saveIdentity(q,users[1],subject),/өөр 7K ID/);await assert.rejects(saveIdentity(q,users[0],nonce()),/өмнө нь/);
  const proof=nonce();await q("apple_pending_signups").insert({nonce_hash:sha256(proof),subject,remember_me:false,expires_at:expiry()});await assert.rejects(attachPendingIdentity(q,users[1],proof),/өөр 7K ID/);await attachPendingIdentity(q,users[0],proof);await assert.rejects(attachPendingIdentity(q,users[0],proof),/хугацаа дууссан/);
  const expired=nonce();await q("apple_pending_signups").insert({nonce_hash:sha256(expired),subject,remember_me:true,expires_at:new Date(Date.now()-1000)});await assert.rejects(attachPendingIdentity(q,users[0],expired),/хугацаа дууссан/);throw rollback;
 });}catch(error){if(error!==rollback)throw error;}
});
test.after(async()=>{await db().destroy();});
