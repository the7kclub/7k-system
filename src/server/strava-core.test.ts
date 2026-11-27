import test from "node:test";
import assert from "node:assert/strict";
import {randomBytes} from "node:crypto";
import {claimState,exchangeCode,expiry,identityFromResponse,nonce,publicCallback,safeNext,saveIdentity,sealTokens,sha256,unsealTokens} from "./strava-core";
import {db} from "./db";
import {nextClubNo} from "./club";

const secret=randomBytes(32).toString("hex");
const tokens={access_token:nonce(),refresh_token:nonce(),expires_at:Math.floor(Date.now()/1000)+3600};
test("provider tokens are authenticated ciphertext; tampering or another key fails",()=>{
  const sealed=sealTokens(tokens,secret);
  assert(!sealed.includes(tokens.access_token));assert(!sealed.includes(tokens.refresh_token));
  assert.deepEqual(unsealTokens(sealed,secret),tokens);
  assert.notEqual(sealTokens(tokens,secret),sealed);
  const parts=sealed.split("."),tag=Buffer.from(parts[2],"base64url");tag[0]^=1;parts[2]=tag.toString("base64url");
  assert.throws(()=>unsealTokens(parts.join("."),secret));
  assert.throws(()=>unsealTokens(sealed,nonce()));
});
test("return paths stay in the app, including encoded redirect attempts",()=>{
  for(const value of ["https://example.com","//example.com","/%2fexample.com","/\\example.com","/%5cexample.com","/auth/strava/callback","/login","/%00"]){assert.equal(safeNext(value),"/profile");}
  assert.equal(safeNext("/calendar?year=2027#cal-results"),"/calendar?year=2027#cal-results");
  assert.equal(publicCallback("https://club.example/auth/strava/callback"),"https://club.example/auth/strava/callback");
  assert.throws(()=>publicCallback("http://club.example/auth/strava/callback"));
  assert.throws(()=>publicCallback("https://club.example/other"));
});
test("malformed token responses cannot establish an athlete identity",()=>{
  assert.throws(()=>identityFromResponse({...tokens,athlete:{id:-1}},secret,"read"));
  const result=identityFromResponse({...tokens,athlete:{id:12345,firstname:"Тест",lastname:"Гүйгч"}},secret,"read");
  assert.equal(result.athlete_id,"12345");assert.equal(result.athlete_name,"Тест Гүйгч");
  assert.deepEqual(unsealTokens(result.token_ciphertext,secret),tokens);
});
test("token exchange calls only the fixed provider endpoint and sanitizes failures",async()=>{
  const oldId=process.env.STRAVA_CLIENT_ID,oldSecret=process.env.STRAVA_CLIENT_SECRET;
  process.env.STRAVA_CLIENT_ID="12345";process.env.STRAVA_CLIENT_SECRET=secret;
  try {
    const request:typeof fetch=async(input,init)=>{
      assert.equal(input,"https://www.strava.com/oauth/token");assert.equal(init?.method,"POST");assert.equal(init?.redirect,"error");
      const body=init?.body as URLSearchParams;assert.equal(body.get("grant_type"),"authorization_code");assert.equal(body.get("code"),"test-code");
      return Response.json({...tokens,athlete:{id:12345,firstname:"Тест"}});
    };
    assert.equal((await exchangeCode("test-code","read",request)).athlete_id,"12345");
    await assert.rejects(exchangeCode("test-code","read",async()=>new Response(secret,{status:401})),e=>e instanceof Error&&!e.message.includes(secret));
  } finally {if(oldId===undefined)delete process.env.STRAVA_CLIENT_ID;else process.env.STRAVA_CLIENT_ID=oldId;if(oldSecret===undefined)delete process.env.STRAVA_CLIENT_SECRET;else process.env.STRAVA_CLIENT_SECRET=oldSecret;}
});
test("OAuth states are browser-bound, expiring and consumed once; identities cannot merge accounts",async()=>{
  const rollback=new Error("rollback fixtures");
  try {
    await db().transaction(async trx=>{
      const state=nonce(),browser=nonce();
      await trx("strava_oauth_states").insert({state_hash:sha256(state),browser_hash:sha256(browser),user_id:null,next_path:"/profile",remember_me:true,expires_at:expiry()});
      assert.equal(await claimState(trx,state,nonce()),null);
      assert.equal((await claimState(trx,state,browser))?.next_path,"/profile");
      assert.equal(await claimState(trx,state,browser),null);
      const expired=nonce();await trx("strava_oauth_states").insert({state_hash:sha256(expired),browser_hash:sha256(browser),next_path:"/profile",expires_at:new Date(Date.now()-1000)});
      assert.equal(await claimState(trx,expired,browser),null);
      const users=[];
      for(let i=0;i<2;i++){
        const [user]=await trx("users").insert({name:"Тест гүйгч",email:`test-${nonce()}@test.invalid`,password_hash:"disabled",role:"user",club_no:await nextClubNo(trx)}).returning("id");users.push(user.id);
      }
      const athlete=String(8_000_000_000_000+Math.floor(Math.random()*1_000_000));
      const identity={athlete_id:athlete,athlete_name:"Тест гүйгч",scope:"read",token_ciphertext:sealTokens(tokens,secret)};
      await saveIdentity(trx,users[0],identity);await saveIdentity(trx,users[0],identity);
      await assert.rejects(saveIdentity(trx,users[1],identity),/өөр 7K ID/);
      await assert.rejects(saveIdentity(trx,users[0],{...identity,athlete_id:String(Number(athlete)+1)}),/эхлээд салгана/);
      assert.equal(Number((await trx("strava_accounts").where({user_id:users[0]}).first("athlete_id")).athlete_id),Number(athlete));
      throw rollback;
    });
  } catch(e) {if(e!==rollback)throw e;}
});
test.after(async()=>{await db().destroy();});
