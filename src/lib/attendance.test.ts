import test from "node:test";
import assert from "node:assert/strict";
import {attendanceDay,attendanceWeek,attendanceYear} from "./attendance";

const row=(eventId:number,date:string)=>({eventId,date,title:"Run",distanceKm:7});

test("A week starts on Monday in Ulaanbaatar, including a UTC Sunday crossing midnight",()=>{
  assert.equal(attendanceDay("2026-11-29T16:00:00Z"),"2026-11-30");
  assert.equal(attendanceWeek("2026-11-29T15:59:00Z"),"2026-11-23");
  assert.equal(attendanceWeek("2026-11-29T16:00:00Z"),"2026-11-30");
  assert.equal(attendanceWeek("2026-11-23"),"2026-11-23");
});

test("Different days and multiple runs on one day aggregate into the same weekly cell",()=>{
  const history=[row(1,"2026-11-23T02:00:00Z"),row(2,"2026-11-29T02:00:00Z"),row(3,"2026-11-29T03:00:00Z"),row(4,"2026-11-30T02:00:00Z")];
  const {weeks}=attendanceYear(history,2026);
  assert.deepEqual(weeks.find(w=>w.start==="2026-11-23")?.rows.map(r=>r.eventId),[1,2,3]);
  assert.equal(weeks.find(w=>w.start==="2026-11-30")?.rows.length,1);
});

test("Partial weeks at New Year count only the selected year's check-ins",()=>{
  const history=[row(1,"2025-12-31T15:59:00Z"),row(2,"2025-12-31T16:00:00Z"),row(3,"2026-01-04T02:00:00Z")];
  const last=attendanceYear(history,2025).weeks.at(-1)!;
  const first=attendanceYear(history,2026).weeks[0];
  assert.equal(first.start,last.start);
  assert.deepEqual([first.from,first.to],["2026-01-01","2026-01-04"]);
  assert.deepEqual(first.rows.map(r=>r.eventId),[2,3]);
  assert.deepEqual([last.from,last.to],["2025-12-29","2025-12-31"]);
  assert.deepEqual(last.rows.map(r=>r.eventId),[1]);
});

test("Weekly ranges cover every day exactly once, including leap years and a 54-week calendar",()=>{
  for(const year of [2000,2024,2025,2026,2028,2040,2100]){
    const {weeks}=attendanceYear([],year);
    const days:string[]=[];
    for(const week of weeks){
      assert.equal(new Date(week.start).getUTCDay(),1);
      for(let date=new Date(week.from);date.toISOString().slice(0,10)<=week.to;date.setUTCDate(date.getUTCDate()+1))days.push(date.toISOString().slice(0,10));
    }
    assert.equal(days.length,year%4===0&&(year%100!==0||year%400===0)?366:365);
    assert.equal(new Set(days).size,days.length);
    assert.equal(days[0],`${year}-01-01`);
    assert.equal(days.at(-1),`${year}-12-31`);
  }
  assert.equal(attendanceYear([],2040).weeks.length,54);
});

test("An empty year stays empty instead of borrowing attendance from a shared boundary week",()=>{
  const {rows,weeks}=attendanceYear([row(1,"2025-12-31T15:59:00Z")],2026);
  assert.equal(rows.length,0);
  assert(weeks.every(w=>w.rows.length===0));
});
