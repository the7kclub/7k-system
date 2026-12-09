import test from "node:test";
import assert from "node:assert/strict";
import {attendanceDay,attendanceYear} from "./attendance";

const row=(eventId:number,date:string)=>({eventId,date,title:"Run",distanceKm:7});

test("Attendance uses the event's Ulaanbaatar day and keeps multiple check-ins on a day",()=>{
  const history=[row(1,"2025-12-31T16:30:00Z"),row(2,"2026-01-01T02:00:00Z"),row(3,"2025-12-31T15:59:00Z")];
  assert.equal(attendanceDay(history[0].date),"2026-01-01");
  const year=attendanceYear(history,2026);
  assert.equal(year.rows.length,2);
  assert.deepEqual(year.byDay.get("2026-01-01")?.map(r=>r.eventId),[1,2]);
  assert.equal(year.byDay.has("2025-12-31"),false);
});

test("Calendar covers every day including leap day, with Monday-first padding only outside the year",()=>{
  for(const year of [2024,2025,2026,2028,2040]){
    const {cells}=attendanceYear([],year);
    const days=cells.filter((day):day is string=>day!==null);
    const leap=year%4===0;
    assert.equal(days.length,leap?366:365);
    assert.equal(new Set(days).size,days.length);
    assert.equal(days[0],`${year}-01-01`);
    assert.equal(days.at(-1),`${year}-12-31`);
    assert.equal(cells.length%7,0);
    assert.equal(cells.indexOf(days[0]),(new Date(`${year}-01-01`).getUTCDay()+6)%7);
    assert.equal(days.includes(`${year}-02-29`),leap);
  }
});

test("An empty year stays empty instead of borrowing attendance from another year",()=>{
  const {rows,byDay}=attendanceYear([row(1,"2025-05-18T02:00:00Z")],2026);
  assert.equal(rows.length,0);
  assert.equal(byDay.size,0);
});
