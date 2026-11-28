import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {db} from './db';
import {nextClubNo,eventItems} from './club';
import {experienceOf} from '../lib/event-options';
import {respond,withdraw,approveRsvp} from './event-rsvp';
import {canReadEvent,canSeeAlbum} from './event-access';
import {postComment,changeComment,readFeed} from './event-feed-store';
import {materializeReminders} from './event-notifications';
import {manage} from './event-management';
import {album,addPhoto,profile} from './member-store';
import {buildCombinedIcs} from '../lib/races/ics';
import type {User} from './types';

test('Party capacity, FIFO, approval, privacy, moderation, real reminders and cancellation share persisted state',async()=>{
 const rollback=new Error('rollback ecosystem fixtures');
 try{await db().transaction(async q=>{
  const people:User[]=[];for(let i=0;i<4;i++){const no=await nextClubNo(q);const [u]=await q('users').insert({name:`Эко тест ${i}`,email:`ecosystem-${randomUUID()}@test.invalid`,password_hash:'disabled',club_no:no,role:i===0?'admin':'user'}).returning('id');people.push({id:u.id,name:`Эко тест ${i}`,email:'private@test.invalid',clubId:`7K-${String(no).padStart(4,'0')}`,role:i===0?'admin':'user'});}
  const [host,a,b,c]=people;
  const starts=new Date(Date.now()+30*3600000),ends=new Date(starts.getTime()+3600000);
  const o=experienceOf({maxPlusOnes:2,distances:['3K','7K'],paces:['6:00'],questions:['Хэрэгцээ'],guestList:'attendees',photos:'attendees',showCounts:false,showSelections:false});
  const [e]=await q('events').insert({title:'Эко тест',starts_at:starts,ends_at:ends,checkin_code:'0000',published:true,capacity:3,experience:JSON.stringify(o)}).returning('*');
  const details={distance:'7K',pace:'6:00',answers:{'Хэрэгцээ':'Үгүй'},plusOnes:1};
  await assert.rejects(respond(q,a.id,e.id,'going'),/Зайгаа/);
  await assert.rejects(respond(q,a.id,e.id,'going',{...details,plusOnes:3}),/Нэмэлт/);
  assert.equal((await respond(q,a.id,e.id,'going',details)).my?.status,'going');
  assert.equal((await respond(q,b.id,e.id,'going',details)).my?.status,'waitlist');
  assert.equal((await respond(q,c.id,e.id,'going',{...details,plusOnes:0})).my?.status,'waitlist','smaller group cannot jump the queue');
  await withdraw(q,a.id,e.id);assert.equal((await q('rsvps').where({event_id:e.id,user_id:b.id}).first()).status,'going');assert.equal((await q('rsvps').where({event_id:e.id,user_id:c.id}).first()).status,'going');
  const publicItem=(await eventItems(q,[e],null))[0];assert.equal(publicItem.countsVisible,false);assert.equal(publicItem.goingCount,0);assert.equal(publicItem.seatsLeft,null);
  assert.equal((await eventItems(q,[e],host.id))[0].goingCount,3);
  assert.equal(canReadEvent({...e,experience:experienceOf({visibility:'members'})},null),false);assert.equal(canReadEvent({...e,published:false},a),false);assert.equal(canReadEvent({...e,published:false},host),true);
  assert.equal(await canSeeAlbum(q,{...e,experience:experienceOf({...o,photosBefore:true})},a),false);
  assert.equal(await canSeeAlbum(q,{...e,experience:experienceOf({...o,photosBefore:true})},b),true);
  await assert.rejects(postComment(q,a,e.id,'Гадны мессеж',false),/бүртгүүлнэ/);
  const post=await postComment(q,b,e.id,'Мэнд',false);assert.equal((await readFeed(q,e.id,a)).comments.length,0);
  await assert.rejects(changeComment(q,c,post.id,'edit','Халдсан'),/Эрх/);
  await changeComment(q,b,post.id,'edit','Сайн уу');await changeComment(q,c,post.id,'report');await changeComment(q,c,post.id,'report');
  assert.equal((await readFeed(q,e.id,host)).comments[0].reportCount,1);
  const announcement=await postComment(q,host,e.id,'Шинэ уулзах цэг',true);assert.equal((await readFeed(q,e.id,null)).announcements[0].id,announcement.id);
  assert.equal(Number((await q('event_notifications').where({event_id:e.id,kind:'announcement'}).count('* as n').first())!.n),2);
  await q('rsvps').where({event_id:e.id,user_id:c.id}).update({notify:false});
  await q('events').where({id:e.id}).update({starts_at:new Date(Date.now()+3600000),ends_at:new Date(Date.now()+7200000)});
  await q('rsvps').where({event_id:e.id}).update({updated_at:new Date(Date.now()-30*3600000)});
  await materializeReminders(q);await materializeReminders(q);
  assert.equal(Number((await q('event_notifications').where({event_id:e.id,kind:'reminder',user_id:b.id}).count('* as n').first())!.n),2);
  assert.equal(Number((await q('event_notifications').where({event_id:e.id,kind:'reminder',user_id:c.id}).count('* as n').first())!.n),0);
  // Approval reserves no seat until the host decides, and still obeys capacity.
  await q('events').where({id:e.id}).update({experience:JSON.stringify({...o,approval:true})});
  assert.equal((await respond(q,a.id,e.id,'going',details)).my?.status,'pending');
  await approveRsvp(q,e.id,a.id,true,host.id);assert.equal((await q('rsvps').where({event_id:e.id,user_id:a.id}).first()).status,'waitlist');
  await withdraw(q,b.id,e.id);assert.equal((await q('rsvps').where({event_id:e.id,user_id:a.id}).first()).status,'going');
  const copied=await manage(q,host,e.id,'duplicate');assert.equal((await q('events').where({id:copied.id}).first()).published,false);assert.equal(Number((await q('rsvps').where({event_id:copied.id}).count('* as n').first())!.n),0);
  await manage(q,host,e.id,'cancel');await manage(q,host,e.id,'cancel');await assert.rejects(respond(q,b.id,e.id,'going',details),/хаагдсан/);
  assert.equal(Number((await q('event_audit').where({event_id:e.id,action:'cancel'}).count('* as n').first())!.n),1);
  assert.equal(Number((await q('event_notifications').where({event_id:e.id,kind:'cancelled',user_id:a.id}).count('* as n').first())!.n),1);
  const cancelled=(await eventItems(q,[await q('events').where({id:e.id}).first()],a.id))[0];
  const ics=buildCombinedIcs([], [cancelled],'mn');assert(ics.includes('DTEND:'));assert(ics.includes('STATUS:CANCELLED'));assert(!buildCombinedIcs([],[{...cancelled,endsAt:null}],'mn').includes('DTEND:'));
  // Private archives cannot leak attendance or pictures through member history.
  const [past]=await q('events').insert({title:'Хувийн архив',starts_at:new Date(Date.now()-86400000),published:true,checkin_code:'0000',experience:JSON.stringify(experienceOf({photos:'attendees',guestList:'hidden'}))}).returning('*');
  await q('attendance').insert({event_id:past.id,user_id:b.id});await q('rsvps').insert({event_id:past.id,user_id:b.id,status:'going'});
  await addPhoto(b,{eventId:past.id,caption:'Дурсамж',imageUrl:'https://example.com/photo.jpg'},q);
  await assert.rejects(album(q,a,past.id),/эрх/);assert.equal((await album(q,b,past.id)).photoCount,1);
  const firstPhoto=(await album(q,b,past.id)).photos[0].id;
  for(let i=0;i<25;i++){const media=randomUUID();await q('club_media').insert({id:media,user_id:b.id,purpose:'event',external_url:`https://example.com/photo-${i}.jpg`});await q('event_photos').insert({event_id:past.id,user_id:b.id,media_id:media,caption:'Хуудасны тест'});}
  const firstPage=await album(q,b,past.id);assert.equal(firstPage.photos.length,24);assert.equal(firstPage.photoCount,26);
  const legacyLink=await album(q,b,past.id,1,firstPhoto);assert.equal(legacyLink.page,2);assert(legacyLink.photos.some(p=>p.id===firstPhoto));
assert(!(await profile(q,a,b.clubId)).history.some(h=>h.eventId===past.id));
  await q('event_comments').insert(Array.from({length:35},(_,i)=>({event_id:e.id,user_id:b.id,body:`Хуучин мессеж ${i}`})));
  const page=await readFeed(q,e.id,host);assert.equal(page.comments.length,30);assert.equal(page.hasMore,true);
  const older=await readFeed(q,e.id,host,page.comments.at(-1)!.id);assert.equal(older.hasMore,false);assert(!older.comments.some(c=>page.comments.some(p=>p.id===c.id)));
  await changeComment(q,host,post.id,'delete');assert.equal((await q('event_comments').where({id:post.id}).first()),undefined);
  throw rollback;
 });}catch(error){if(error!==rollback)throw error;}
});
test.after(async()=>{await db().destroy();});

test('Simultaneous RSVP parties cannot oversell the last seats',async()=>{
 const k=db(),users:number[]=[],events:number[]=[];
 try{
  await k.transaction(async q=>{for(let i=0;i<3;i++){const [u]=await q('users').insert({name:'Зэрэг бүртгэлийн тест',email:`concurrent-${randomUUID()}@test.invalid`,password_hash:'disabled',club_no:await nextClubNo(q),role:'user'}).returning('id');users.push(u.id);}const [e]=await q('events').insert({title:'Зэрэг бүртгэлийн тест',starts_at:new Date(Date.now()+86400000),capacity:2,checkin_code:'0000',published:true,experience:JSON.stringify(experienceOf({maxPlusOnes:1}))}).returning('id');events.push(e.id);});
  await Promise.all(users.map(id=>respond(k,id,events[0],'going',{plusOnes:1})));
  const rows=await k('rsvps').where({event_id:events[0]});assert.equal(rows.filter(r=>r.status==='going').length,1);assert.equal(rows.filter(r=>r.status==='waitlist').length,2);
 }finally{if(events.length)await k('events').whereIn('id',events).delete();if(users.length)await k('users').whereIn('id',users).delete();}
});
