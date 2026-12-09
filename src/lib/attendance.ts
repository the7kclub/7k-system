import type {AttendanceRow} from "../server/types";
import {parts} from "./format";

/** Event dates use the club's Ulaanbaatar day, regardless of the viewer's zone. */
export function attendanceDay(value:string):string {
  const {y,m,d}=parts(value);
  return `${y}-${String(m).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
}

export function attendanceYear(history:AttendanceRow[],year:number) {
  const rows=history.filter(row=>parts(row.date).y===year);
  const byDay=new Map<string,AttendanceRow[]>();
  for(const row of rows){
    const day=attendanceDay(row.date);
    byDay.set(day,[...(byDay.get(day)??[]),row]);
  }
  const first=new Date(Date.UTC(year,0,1));
  // Monday first, with blank cells outside this calendar year.
  const offset=(first.getUTCDay()+6)%7;
  const length=(Date.UTC(year+1,0,1)-first.getTime())/86400000;
  const cells=Array.from({length:Math.ceil((offset+length)/7)*7},(_,i)=>{
    const day=i-offset;
    return day<0||day>=length?null:new Date(first.getTime()+day*86400000).toISOString().slice(0,10);
  });
  return {rows,byDay,cells};
}
