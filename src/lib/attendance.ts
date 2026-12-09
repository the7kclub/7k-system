import type {AttendanceRow} from "../server/types";
import {parts} from "./format";

/** Event dates use the club's Ulaanbaatar day, regardless of the viewer's zone. */
export function attendanceDay(value:string):string {
  const {y,m,d}=parts(value);
  return `${y}-${String(m).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
}

/** Monday of the event's local week, shared by the heatmap and history filter. */
export function attendanceWeek(value:string):string {
  const date=new Date(`${attendanceDay(value)}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);
  return date.toISOString().slice(0,10);
}

export interface AttendanceWeek {
  start:string;
  from:string;
  to:string;
  rows:AttendanceRow[];
}

export function attendanceYear(history:AttendanceRow[],year:number) {
  const rows=history.filter(row=>parts(row.date).y===year);
  const byWeek=new Map<string,AttendanceRow[]>();
  for(const row of rows){
    const start=attendanceWeek(row.date);
    byWeek.set(start,[...(byWeek.get(start)??[]),row]);
  }
  const first=`${year}-01-01`,last=`${year}-12-31`;
  const weeks:AttendanceWeek[]=[];
  for(let date=new Date(`${attendanceWeek(first)}T00:00:00Z`);date.toISOString().slice(0,10)<=last;date.setUTCDate(date.getUTCDate()+7)){
    const start=date.toISOString().slice(0,10);
    const sunday=new Date(date);sunday.setUTCDate(sunday.getUTCDate()+6);
    const end=sunday.toISOString().slice(0,10);
    // Boundary weeks show and count only dates within the selected calendar year.
    weeks.push({start,from:start<first?first:start,to:end>last?last:end,rows:byWeek.get(start)??[]});
  }
  return {rows,weeks};
}
