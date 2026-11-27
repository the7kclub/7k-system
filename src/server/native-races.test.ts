import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {db} from './db';
import {nextClubNo} from './club';
import {reviewSubmission,toPublicRace} from './race-store';
import {totp,base32,seal,unseal} from './race-mfa';
import {emptyRace,raceSchema,monthCells,shiftDate,safeWebUrl,type NativeRace} from '../lib/races/model';
import {buildIcs,googleCalendarUrl} from '../lib/races/ics';
test('Date-only grid and exports keep leap days and escape injection, including UTF-8 folding',()=>{
 const originalTZ=process.env.TZ;try{for(const tz of ['Pacific/Kiritimati','America/Los_Angeles']){process.env.TZ=tz;assert(monthCells('2028-02').includes('2028-02-29'));assert.equal(shiftDate('2028-02-29',1),'2028-03-01');const race:NativeRace={...emptyRace,id:1,isDemo:false,nameMn:'Монголын гүйлт '.repeat(15)+'\r\nEND:VEVENT',date:'2028-02-29',courseMapUrl:'https://www.strava.com/routes/123'};const ics=buildIcs([race],'mn');assert(ics.includes('DTSTART;VALUE=DATE:20280229'));assert(ics.includes('DTEND;VALUE=DATE:20280301'));assert.equal(ics.split('\r\n').filter(l=>l==='END:VEVENT').length,1);assert(ics.split('\r\n').every(l=>Buffer.byteLength(l)<=75));assert.equal(new URL(googleCalendarUrl(race,'mn')).searchParams.get('dates'),'20280229/20280301');}}finally{if(originalTZ===undefined)delete process.env.TZ;else process.env.TZ=originalTZ;}
});
test('Safe course links accept web maps without a file extension, reject script and private addresses',()=>{
 for(const s of ['javascript:alert(1)','http://localhost/x','http://127.0.0.1/x','http://10.0.0.1/x','https://foo.internal/x','https://user:pass@example.com/x'])assert.equal(safeWebUrl(s),'');
 assert(safeWebUrl('https://www.strava.com/routes/123'));
 assert(safeWebUrl('https://8.8.8.8/map'));assert.equal(safeWebUrl('http://[::1]/map'),'');assert.equal(safeWebUrl('http://[::ffff:127.0.0.1]/map'),'');
 assert(raceSchema.safeParse({...emptyRace,nameMn:'Тест',date:'2028-02-29',courseMapUrl:'https://maps.google.com/route'}).success);
 assert(!raceSchema.safeParse({...emptyRace,nameMn:'Тест',date:'2027-02-29'}).success);
});
test('Authenticator matches RFC 6238, authenticates ciphertext, and rejects tampering',()=>{
 assert.equal(totp(base32(Buffer.from('12345678901234567890')),1),'287082');process.env.RACE_MFA_KEY=randomBytes(32).toString('hex');const s=base32(randomBytes(20)),cipher=seal(s);assert(!cipher.includes(s));assert.equal(unseal(cipher),s);const a=cipher.split('.');a[1]=Buffer.alloc(16).toString('base64url');assert.throws(()=>unseal(a.join('.')));
});
test('Approval atomically publishes and retries reuse one race; invalid or unverified submissions stay private',async()=>{
 const rollback=new Error('rollback');try{await db().transaction(async trx=>{
  const users=[];for(const role of ['admin','user']){const [u]=await trx('users').insert({name:'Тест',email:`race-${randomBytes(12).toString('hex')}@test.invalid`,password_hash:'disabled',role,club_no:await nextClubNo(trx)}).returning('id');users.push(u.id);}
  const payload={...emptyRace,nameMn:'[ТЕСТ] Уралдаан',nameEn:'Test race',date:'2028-02-29'};
  const [s]=await trx('race_submissions').insert({user_id:users[1],request_key:'test',payload:JSON.stringify(payload),kind:'community'}).returning('id');
  const first=await reviewSubmission(trx,users[0],s.id,true,'verified');const again=await reviewSubmission(trx,users[0],s.id,true,'retry');assert.equal(first.raceId,again.raceId);
  const published=await trx('races').where({id:first.raceId,review_status:'published'}).first();assert.equal(published.date,'2028-02-29');assert.equal((await trx('race_audit').where({action:'race_published',target:String(first.raceId)})).length,1);
  const response=toPublicRace(published);assert(!('owner_id' in response));assert(!('email' in response));assert(!('details' in response));
  const [missing]=await trx('race_submissions').insert({user_id:users[1],request_key:'missing',payload:JSON.stringify({...payload,date:''}),kind:'community'}).returning('id');await assert.rejects(reviewSubmission(trx,users[0],missing.id,true,''),/Complete valid/);assert.equal((await trx('race_submissions').where({id:missing.id}).first()).status,'pending');
  const [unverified]=await trx('race_submissions').insert({user_id:users[1],request_key:'unverified',payload:JSON.stringify(payload),kind:'organizer'}).returning('id');await assert.rejects(reviewSubmission(trx,users[0],unverified.id,true,''),/Organizer is not verified/);
  throw rollback;
 });}catch(e){if(e!==rollback)throw e;}
});
test.after(async()=>{await db().destroy();});
