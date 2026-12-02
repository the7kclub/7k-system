import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {db} from "./db";
import {nextClubNo} from "./club";
import {profile,members,saveDetails,saveMedal,deleteMedal,addPhoto,album,albums,deletePhoto,safeImageUrl,socialUrl} from "./member-store";
import {imageMime} from "./member-media";
import type {User} from "./types";

test("image and social links reject private hosts, scripts, credentials and unexpected profiles",()=>{
  for(const url of ["http://example.com/x.png","https://127.0.0.1/x","https://2130706433/x","https://[::1]/x","https://x.internal/x","https://localhost/x","https://user:pass@example.com/x","javascript:alert(1)"])
    assert.throws(()=>safeImageUrl(url));
  assert.equal(safeImageUrl("https://example.com/photo.jpg"),"https://example.com/photo.jpg");
  assert.equal(socialUrl("https://instagram.com/runner/?ref=tracking","instagram"),"https://www.instagram.com/runner");
  assert.equal(socialUrl("https://strava.com/athletes/123","strava"),"https://www.strava.com/athletes/123");
  assert.throws(()=>socialUrl("https://www.strava.com/clubs/123","strava"));
  assert.throws(()=>socialUrl("https://instagram.com.evil.example/runner","instagram"));
  assert.throws(()=>imageMime(new TextEncoder().encode("<svg onload=alert(1)>")));
  assert.equal(imageMime(new Uint8Array([137,80,78,71,13,10,26,10])),"image/png");
});
test("member profiles, medal ownership, shared attendance and event albums use one protected dataset",async()=>{
  const rollback=new Error("rollback member fixtures");
  try{await db().transaction(async q=>{
    const users:User[]=[];
    for(let i=0;i<2;i++){const no=await nextClubNo(q),[u]=await q("users").insert({email:`member-${randomUUID()}@test.invalid`,password_hash:"disabled",name:`Гишүүний тест ${i}`,club_no:no,role:"user"}).returning("id");users.push({id:u.id,email:"private@test.invalid",name:`Гишүүний тест ${i}`,role:"user",clubId:`7K-${String(no).padStart(4,"0")}`});}
    const [a,b]=users;
    const makeEvent=async(published:boolean,future=false)=>(await q("events").insert({title:"Тест дурсамж",starts_at:new Date(Date.now()+(future?86400000:-86400000)),checkin_code:"0000",published,distance_km:7}).returning("id"))[0].id as number;
    const past=await makeEvent(true),draft=await makeEvent(false),future=await makeEvent(true,true);
    await q("attendance").insert([{user_id:a.id,event_id:past},{user_id:b.id,event_id:past},{user_id:a.id,event_id:draft}]);
    await saveDetails(a,{name:"Шинэ нэр",imageUrl:"https://example.com/avatar.jpg",instagramUrl:"https://instagram.com/runner",stravaUrl:"https://strava.com/athletes/123"},q);
    await saveMedal(a,{title:"Анхны медаль",raceName:"Тест уралдаан",distance:"21 км",earnedOn:"2025-01-01",imageUrl:"https://example.com/medal.jpg"},q);
    const p=await profile(q,b,a.clubId);assert.equal(p.name,"Шинэ нэр");assert.equal(p.isOwn,false);assert.equal(p.history.length,1);assert.equal(p.sharedEvents.length,1);assert.equal(p.stats.attendanceCount,1);assert.equal(p.medals.length,1);assert.equal(p.medals[0].earnedYear,2025);assert(!("email" in p));assert(!("upcoming" in p));assert(!("orders" in p));
    await assert.rejects(saveMedal(b,{id:p.medals[0].id,title:"Халдсан",raceName:"",distance:""},q),/Медаль олдсонгүй/);
    await assert.rejects(deleteMedal(q,b.id,p.medals[0].id),/Медаль олдсонгүй/);
    await assert.rejects(saveDetails(b,{assetId:p.avatarAssetId!,instagramUrl:"",stravaUrl:""},q),/эрх хүрэхгүй/);
    await assert.rejects(addPhoto(a,{eventId:draft,caption:"",imageUrl:"https://example.com/photo.jpg"},q),/нийтэлсэн/);
    await assert.rejects(addPhoto(a,{eventId:future,caption:"",imageUrl:"https://example.com/photo.jpg"},q),/Өнгөрсөн/);
    const photo=await addPhoto(a,{eventId:past,caption:"Хамтдаа",imageUrl:"https://example.com/photo.jpg"},q);
    assert.equal((await albums(q)).find(x=>x.eventId===past)?.photoCount,1);assert.equal((await album(q,b,past)).photos[0].canDelete,false);
    await assert.rejects(deletePhoto(q,b,photo),/эрх хүрэхгүй/);
    assert.equal((await album(q,a,past)).photos[0].canDelete,true);
    await deletePhoto(q,{...b,role:"organizer"},photo);assert.equal((await album(q,a,past)).photoCount,0);
    assert(!(await albums(q)).some(x=>x.eventId===past));
    assert((await members(q,"Шинэ нэр",1)).members.some(m=>m.clubId===a.clubId));
    await saveMedal(a,{title:"Онтой медаль",raceName:"Онтой уралдаан",earnedYear:2026,distance:""},q);
    const annual=(await profile(q,a,a.clubId)).medals;
    assert.equal(annual[0].earnedYear,2026);assert.equal(annual[0].earnedOn,null);assert.equal(annual[1].earnedYear,2025);
    await saveMedal(a,{id:annual[0].id,title:"Онтой медаль",raceName:"Онтой уралдаан",earnedYear:2024,distance:""},q);
    assert.equal((await profile(q,a,a.clubId)).medals[1].earnedYear,2024);
    await deleteMedal(q,a.id,annual[0].id);
    await deleteMedal(q,a.id,p.medals[0].id);assert.equal((await profile(q,a,a.clubId)).medals.length,0);
    throw rollback;
  });}catch(error){if(error!==rollback)throw error;}
});
test.after(async()=>{await db().destroy();});
