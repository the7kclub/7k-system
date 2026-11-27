import {AnimatedSegments} from "../components/AnimatedSegments";
import {useLanguage as useSiteLanguage, translate as uiText} from "../lib/i18n";
import {z}                                  from "zod";
import {useEffect, useRef, useState, type ReactNode}                          from "react";
import {useQuery}                           from "@tanstack/react-query";
import {Link, createFileRoute, useLocation}              from "@tanstack/react-router";
import {listRaces}                          from "../server/calendar";
import {listPublicEvents}                         from "../server/events";
import type {EventItem, RaceItem}           from "../server/types";
import {DemoChip, Select, toastError}               from "../components/ui";
import {fee, parts, time, weekday}          from "../lib/format";
import {calendarSources} from "../lib/calendar-events";
import {MonthCalendar, type CalendarMark} from "../components/MonthCalendar";
import {RaceDialog} from "../components/races/RaceDialog";
import {StreamSearch}                      from "../components/StreamSearch";
import {CalendarPopover, CalendarIcon} from "../components/CalendarPopover";

import {CalendarRacePanels,CalendarRaceActions} from "../components/races/CalendarRacePanels";
import {useRaceLanguage} from "../lib/races/i18n";
import {downloadCombinedIcs,raceName,raceLocation} from "../lib/races/ics";

const THIS_YEAR = parts(new Date()).y;
const YEARS     = [THIS_YEAR, THIS_YEAR + 1];

export const Route = createFileRoute("/calendar")({
  validateSearch : z.object({
    race: z.coerce.number().int().positive().optional().catch(undefined),
    compare: z.string().regex(/^\d+(,\d+){0,3}$/).optional().catch(undefined),
    saved: z.literal("1").optional().catch(undefined),
    view : z.enum(["calendar", "list"]).optional().catch(undefined),
    month: z.coerce.number().int().min(1).max(12).optional().catch(undefined),
    day: z.iso.date().optional().catch(undefined),
    find: z.literal("1").optional().catch(undefined),
    year : z.coerce.number().int().min(2000).max(2100).optional().catch(undefined),
    show : z.enum(["all", "7k"]).optional().catch(undefined),
    q    : z.string().max(120).optional().catch(undefined),
  }),
  component      : CalendarPage,
});

// ── one row of the calendar: a race, or a weekly 7K run ──────────────
type Row =
  | {kind: "race"; m: number; sortKey: string; race: RaceItem}
  | {kind: "run"; m: number; sortKey: string; event: EventItem};

function CalendarPage() {
  useSiteLanguage();
  const search = Route.useSearch();
  const {lang}=useRaceLanguage();
  const [saved,setSaved]=useState<number[]>(()=>readSaved());
  useEffect(()=>{const update=()=>setSaved(readSaved());window.addEventListener('storage',update);return()=>window.removeEventListener('storage',update);},[]);
  const save=(id:number)=>setSaved(prev=>{const next=prev.includes(id)?prev.filter(n=>n!==id):[...prev,id];try{localStorage.setItem('7k.saved-races',JSON.stringify(next));}catch{}return next;});
  const year = search.year ?? THIS_YEAR;
  const view = search.view ?? "calendar";
  const trigger = useRef<HTMLElement|null>(null);
  const show   = search.show ?? "all";
  const q      = search.q ?? "";
  const navigate = Route.useNavigate();
  const changeQuery = (value: string) => {
    void navigate({search: prev => ({...prev, q: value || undefined}), replace: true, resetScroll: false});
  };

  const races  = useQuery({
    queryKey : ["races", "all"],
    queryFn  : () => listRaces({data: {}}),
    refetchInterval: 30000,
  });
  const events = useQuery({
    queryKey : ["events", "public"],
    queryFn  : () => listPublicEvents(),
    refetchInterval: 30000,
  });
  useEffect(() => { if (races.error) toastError(races.error); }, [races.error]);
  useEffect(() => { if (events.error) toastError(events.error); }, [events.error]);

  const nativeRaces=(races.data??[]).flatMap(r=>{
    if(!r.details)return [];
    const event=events.data?.find(e=>e.id===r.eventId);
    if(!event)return [r.details];
    const p=parts(event.startsAt);
    return [{...r.details,date:`${p.y}-${pad(p.m)}-${pad(p.d)}`,dateApprox:false}];
  });
  const compareIds=[...new Set(search.compare?.split(',').map(Number)??[])];
  const compare=(id:number)=>{const ids=compareIds.includes(id)?compareIds.filter(n=>n!==id):compareIds.length<4?[...compareIds,id]:compareIds;void navigate({search:p=>({...p,compare:ids.length?ids.join(','):undefined}),resetScroll:false});};
  const selected=nativeRaces.find(r=>r.id===search.race);
  const openRace=(id:number)=>{if(!search.day)trigger.current=document.activeElement as HTMLElement;void navigate({search:p=>({...p,race:id,day:undefined}),resetScroll:false});};
  const actions=(race:RaceItem)=><><button className="rc-button" onClick={()=>openRace(race.id)}>{uiText("Дэлгэрэнгүй")}</button>{race.details&&<CalendarRaceActions race={race.details} saved={saved} save={save} compareIds={compareIds} compare={compare}/>}</>;
  const linkedRace=(id:number)=>(races.data??[]).find(r=>r.eventId===id);
  const eventList = events.data ?? [];
  const years = [...new Set([...YEARS, year, ...(races.data??[]).map(r=>Number(r.date.slice(0,4))), ...eventList.map(e => parts(e.startsAt).y)])].sort((a,b) => a-b);
  const {races: raceList, runs} = calendarSources(races.data ?? [], eventList, year);
  const shown     = raceList.filter((r) => (show === "all" || r.is7k) && (!search.saved || saved.includes(r.id)));

  const allRows: Row[] = [
    ...shown.map((race): Row => ({
      kind: "race", m: parts(race.date).m, race,
      sortKey: race.dateApprox ? `${race.date.slice(0, 8)}15~` : `${race.date}~`,
    })),
    ...runs.filter(e=>!search.saved||!!linkedRace(e.id)&&saved.includes(linkedRace(e.id)!.id)).map((event): Row => {
      const p = parts(event.startsAt);
      return {kind: "run", m: p.m, event,
        sortKey: `${p.y}-${pad(p.m)}-${pad(p.d)} ${p.hh}:${p.mm}`};
    }),
  ].sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  const terms = q.normalize("NFKC").trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const rows = allRows.filter(row => {
    const text = row.kind === "race"
      ? [row.race.title, row.race.details?.nameEn, row.race.place, row.race.details?.locationEn, row.race.organizer, row.race.details?.organizerEn, row.race.distances, row.race.date, row.race.is7k ? uiText("7k 7к") : ""].join(" ")
      : [row.event.title, row.event.place, uiText("{0} км", row.event.distanceKm), row.event.startsAt, uiText("7k 7к")].join(" ");
    const haystack = text.normalize("NFKC").toLocaleLowerCase();
    return terms.every(term => haystack.includes(term));
  });

  const months = Array.from({length: 12}, (_, i) => i + 1);
  const byMonth = months.map((m) => ({m, rows: rows.filter((r) => r.m === m)}));
  const empty   = byMonth.filter((x) => x.rows.length === 0).map((x) => x.m);
  const isDemo  = rows.some(row => row.kind === "race" ? row.race.isDemo : row.event.isDemo);
  const eventRaces: RaceItem[] = runs.filter(e => e.kind === "race" && (!search.saved || !!linkedRace(e.id)&&saved.includes(linkedRace(e.id)!.id))).map(e => {
    const p = parts(e.startsAt);
    return {id: e.id, title: e.title, date: `${p.y}-${pad(p.m)}-${pad(p.d)}`, dateApprox: false,
      place: e.place, distances: uiText("{0} км", e.distanceKm), organizer: "7K", url: null, is7k: true, eventId: e.id, isDemo: e.isDemo};
  });
  const next = terms.length ? null : nextSevenK([...shown, ...eventRaces].sort((a,b) => a.date.localeCompare(b.date)));
  const loading = races.isPending || events.isPending;
  const failed  = races.isError || events.isError;
  const hash = useLocation({select: location => location.hash});
  const linkedEvent = /^event-\d+$/.test(hash) ? eventList.find(e=>String(e.id)===hash.slice(6)) : undefined;
  const activeMonth = search.month ?? (linkedEvent&&parts(linkedEvent.startsAt).y===year?parts(linkedEvent.startsAt).m:parts(new Date()).m);
  const month = `${year}-${pad(activeMonth)}`;
  const dayOf = (row:Row):string|null => row.kind === "race" ? row.race.dateApprox ? null : row.race.date : (()=>{const p=parts(row.event.startsAt);return `${p.y}-${pad(p.m)}-${pad(p.d)}`;})();
  const marks:CalendarMark[] = rows.flatMap(row=>{const date=dayOf(row);return date?[{id:`${row.kind}-${row.kind==="race"?row.race.id:row.event.id}`,date,title:row.kind==="race"?(row.race.details?raceName(row.race.details,lang):row.race.title):row.event.title,kind:row.kind==="race"?(row.race.details?.category??"road"):"trail"}]:[];});
  const dayRows=search.day?rows.filter(row=>dayOf(row)===search.day):[];
  const approxRows=rows.filter(row=>row.kind==="race"&&row.race.dateApprox&&row.m===activeMonth);
  const changeMonth=(value:string)=>{const [y,m]=value.split("-").map(Number);if(y<2000||y>2100)return;void navigate({search:prev=>({...prev,year:y===THIS_YEAR?undefined:y,month:m,day:undefined}),hash:"",resetScroll:false});};
  const closeDay=()=>{void navigate({search:prev=>({...prev,day:undefined,race:undefined}),resetScroll:false});};
  useEffect(()=>{
    if(!search.day&&!search.race&&trigger.current?.isConnected)trigger.current.focus({preventScroll:true});
  },[search.day,search.race]);
  useEffect(() => {
    if(loading||failed||!linkedEvent)return;
    const p=parts(linkedEvent.startsAt),date=`${p.y}-${pad(p.m)}-${pad(p.d)}`;
    const el=view==="list"?document.getElementById(hash):document.querySelector<HTMLElement>(`.cal [data-date="${date}"]`);
    el?.scrollIntoView({block:"center",behavior:"instant"});if(view==="calendar")el?.focus({preventScroll:true});
  }, [hash,loading,failed,year,view,month]);

  return (
    <main className="page cal">
      <header className="wrap cal-compact-heading"><h1>{uiText("Календарь")}{isDemo&&<DemoChip/>}</h1><div className="cal-heading-actions">
        <button className="rc-icon cal-icon-control" type="button" aria-label={uiText("Хайх")} data-tooltip={uiText("Хайх")} aria-expanded={search.find==="1"} aria-controls="calendar-search" data-active={search.find==="1"} onClick={()=>void navigate({search:prev=>({...prev,find:prev.find?undefined:"1"}),resetScroll:false})}><CalendarIcon name="search"/></button>
        <CalendarPopover label={uiText("Бусад")} icon={<CalendarIcon name="more"/>} iconOnly>{close=><div className="cal-menu-actions">
          <button type="button" disabled={loading||failed||!rows.some(r=>r.kind==="run"||!r.race.dateApprox)} onClick={()=>{downloadCombinedIcs(rows.flatMap(r=>r.kind==="race"&&!r.race.dateApprox&&r.race.details?[r.race.details]:[]),rows.flatMap(r=>r.kind==="run"?[r.event]:[]),lang);close();}}>{uiText("Хуанли татах ↓")}</button>
          <Link to="/races/contribute" onClick={close}>{uiText("＋ Уралдаан нэмэх")}</Link>
          <Link to="/races/workspace" onClick={close}>{uiText("Миний санал")}</Link>
          <Link to="/races/organizers" onClick={close}>{uiText("Зохион байгуулагчид")}</Link>
        </div>}</CalendarPopover>
      </div></header>
      {search.find==="1"&&<div id="calendar-search"><StreamSearch value={q} onChange={changeQuery} onSubmit={()=>document.getElementById("cal-results")?.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"})}/></div>}
      <div className="wrap cal-tools">
       <AnimatedSegments className="cal-switch cal-view-switch" label={uiText("Календарийн харагдац")}><Link to="/calendar" search={{...search,view:undefined,day:undefined}} activeOptions={{exact:true,explicitUndefined:true}} resetScroll={false} aria-current={view==="calendar"?"page":undefined} aria-label={uiText("Сарын хуанли")} data-tooltip={uiText("Сарын хуанли")}><CalendarIcon name="grid"/></Link><Link to="/calendar" search={{...search,view:"list",day:undefined}} activeOptions={{exact:true,explicitUndefined:true}} resetScroll={false} aria-current={view==="list"?"page":undefined} aria-label={uiText("Жилийн жагсаалт")} data-tooltip={uiText("Жилийн жагсаалт")}><CalendarIcon name="list"/></Link></AnimatedSegments>
       <CalendarPopover label={uiText("Шүүлтүүр")} icon={<CalendarIcon name="filter"/>} active={show!=="all"||!!search.saved}>{close=><div className="cal-filter-options">
         <div className="cal-filter-year"><span className="label">{uiText("Он")}</span><Select label={uiText("Он")} value={year} options={years.map(y=>({value:y,label:String(y)}))} onChange={y=>void navigate({search:prev=>({...prev,year:y===THIS_YEAR?undefined:y,day:undefined}),hash:"",resetScroll:false})}/></div>
         <p className="label">{uiText("Юуг харуулах")}</p>
         <AnimatedSegments className="cal-switch cal-source-switch" label={uiText("Юуг харуулах")}><Link className="cal-source-all" to="/calendar" search={{...search,show:undefined,day:undefined}} activeOptions={{exact:true,explicitUndefined:true}} resetScroll={false} aria-current={show==="all"?"page":undefined} onClick={close}>{uiText("Бүх гараа")}</Link><Link className="cal-source-club" to="/calendar" search={{...search,show:"7k",day:undefined}} activeOptions={{exact:true,explicitUndefined:true}} resetScroll={false} aria-current={show==="7k"?"page":undefined} onClick={close}>{uiText("Зөвхөн 7K")}</Link></AnimatedSegments>
         <button type="button" className="cal-saved-option" aria-pressed={!!search.saved} onClick={()=>{void navigate({search:p=>({...p,saved:p.saved?undefined:"1",day:undefined}),resetScroll:false});close();}}><span className="cal-option-check" aria-hidden="true">{search.saved?"✓":""}</span>{uiText("Хадгалсан уралдаан")}</button>
       </div>}</CalendarPopover>
      </div>
      {(q||show!=="all"||search.saved)&&<div className="wrap cal-active-filters" aria-label={uiText("Идэвхтэй шүүлтүүр")}>
        {show!=="all"&&<button type="button" onClick={()=>void navigate({search:p=>({...p,show:undefined,day:undefined}),resetScroll:false})}>{uiText("Зөвхөн 7K")}<span aria-hidden="true">×</span><span className="cal-sr-only">{uiText("Цэвэрлэх")}</span></button>}
        {search.saved&&<button type="button" onClick={()=>void navigate({search:p=>({...p,saved:undefined,day:undefined}),resetScroll:false})}>{uiText("Хадгалсан уралдаан")}<span aria-hidden="true">×</span><span className="cal-sr-only">{uiText("Цэвэрлэх")}</span></button>}
        {q&&<button type="button" onClick={()=>changeQuery("")}>«{q}»<span aria-hidden="true">×</span><span className="cal-sr-only">{uiText("Хайлтыг цэвэрлэх")}</span></button>}
      </div>}
      {view==="calendar"&&<section className="wrap cal-month-view" id="cal-results" tabIndex={-1} aria-label={view==="calendar"?uiText("Сарын хуанли"):uiText("Жилийн жагсаалт")}>
       {loading?<p className="skeleton" role="status">{uiText("Ачааллаж байна…")}</p>:failed?<div className="empty"><p>{uiText("Календарийг ачаалж чадсангүй.")}</p><button className="rc-button" onClick={()=>{void races.refetch();void events.refetch();}}>{uiText("Дахин ачаалах")}</button></div>:view==="calendar"?<>
        <MonthCalendar lang={lang} month={month} items={marks} selectedDay={search.day} onMonthChange={changeMonth} onSelectDay={(day,el)=>{trigger.current=el;void navigate({search:prev=>({...prev,day}),resetScroll:false});}}/>
        {!marks.some(mark=>mark.date.startsWith(month))&&<p className="cal-month-empty">{q?uiText("Энэ сарын хайлтад тохирох гараа олдсонгүй."):uiText("Энэ сард яг өдөр нь товлогдсон гараа алга.")}</p>}
        {approxRows.length>0&&<div className="cal-approx"><h2>{uiText("Өдөр нь тодроогүй")}</h2><ul className="cal-rows">{approxRows.map(row=>row.kind==="race"&&<RaceRow key={row.race.id} race={row.race} actions={actions(row.race)}/>)}</ul></div>}
       </>:null}
      </section>}
      {view==="list"&&next&&<NextRace race={next}/>}
      {view==="list"&&      <section className="cal-year" id="cal-results" tabIndex={-1} aria-label={uiText("{0} оны календарь", year)}>
        <div className="wrap">
          <div className="cal-results-head"><h2>{year}<span> {uiText(" оны замууд")}</span></h2><p aria-live="polite">{loading ? uiText("Гараануудыг цуглуулж байна…") : q.trim() ? uiText("«{0}» · {1} гараа", q.trim(), rows.length) : uiText("Уралдаан · Клубын гүйлт · Уулзалт")}</p></div>
          {loading ? (
            <p className="skeleton">{uiText("Ачааллаж байна…")}</p>
          ) : failed ? (
            <div className="empty"><p>{uiText("Календарийг ачаалж чадсангүй.")}</p><button type="button" className="btn btn-quiet" onClick={() => {void races.refetch(); void events.refetch();}}>{uiText("Дахин ачаалах")}</button></div>
          ) : rows.length === 0 ? (
            <div className="empty">
              <p>{q.trim() ? uiText("Таны хайлтад тохирох гараа олдсонгүй.") : uiText("{0} онд {1}гүйлт, уралдаан одоогоор бүртгэгдээгүй байна.", year, show === "7k" ? (lang==="en"?"7K ":"7K-ийн ") : "")}</p>
              <p className="cal-empty-do">
                {q.trim() ? <button type="button" className="link" onClick={() => changeQuery("")}>{uiText("Хайлтыг цэвэрлэх")}</button> : show === "7k"
                  ? <Link className="link" to="/calendar" search={{year, show: "all"}}>{uiText("Бүх уралдааныг харах")}</Link>
                  : <Link className="link" to="/events" search={{view: "upcoming"}}>{uiText("Ойрын гүйлтүүдийг харах")}</Link>}
              </p>
            </div>
          ) : (
            <>
              {byMonth.filter((x) => x.rows.length > 0).map(({m, rows}) => (
                <section key={m} className="cal-month" aria-label={uiText("{0}-р сар", m)}>
                  <h2 className="cal-month-head">
                    <span className="cal-month-num">{lang==="en"?new Intl.DateTimeFormat("en",{month:"short",timeZone:"UTC"}).format(new Date(`${year}-${pad(m)}-01T12:00:00Z`)):m}</span>
                    {lang==="mn"&&<span className="cal-month-word">{uiText("-р сар")}</span>}
                  </h2>
                  <ol className="cal-rows">
                    {rows.map((r) => r.kind === "race"
                      ? <RaceRow key={`r${r.race.id}`} race={r.race} actions={actions(r.race)} />
                      : <RunRow key={`e${r.event.id}`} event={r.event} actions={linkedRace(r.event.id)?actions(linkedRace(r.event.id)!):undefined} />)}
                  </ol>
                </section>
              ))}
              {!terms.length && empty.length > 0 && (
                <p className="cal-quiet-months">
                  <span className="label">{uiText("Төлөвлөгдөөгүй")}</span>
                  <span>{monthRanges(empty)} {uiText(" — одоогоор гүйлт, уралдаан бүртгэгдээгүй.")}</span>
                </p>
              )}
            </>
          )}
        </div>
      </section>}
      {search.day&&!selected&&view==="calendar"&&!loading&&!failed&&<RaceDialog label={search.day} onClose={closeDay}>{dayRows.length?<ul className="cal-day-items">{dayRows.map(row=>row.kind==="race"?<RaceRow key={`r${row.race.id}`} race={row.race} actions={actions(row.race)}/>:<RunRow key={`e${row.event.id}`} event={row.event} actions={linkedRace(row.event.id)?actions(linkedRace(row.event.id)!):undefined}/>)}</ul>:<p>{uiText("Энэ өдөр товлосон гараа алга.")}</p>}</RaceDialog>}
      <div className="wrap"><CalendarRacePanels races={nativeRaces} selected={selected} approximate={selected?.dateApprox} saved={saved} save={save} compareIds={compareIds} compare={compare} onClear={()=>void navigate({search:p=>({...p,compare:undefined}),resetScroll:false})} onClose={closeDay}/></div>
    </main>
  );
}

// Next club race in the shared calendar surface.
function NextRace({race}: {race: RaceItem}) {
  useSiteLanguage();
  const {lang}=useRaceLanguage();
  const p = parts(race.date);
  return (
    <section className="cal-next" aria-label={uiText("Дараагийн 7K уралдаан")}>
      <div className="wrap cal-next-grid">
        <div className="cal-next-when">
          <p className="label">{uiText("Дараагийн 7K уралдаан")}</p>
          {race.isDemo && <DemoChip />}
          <p className="cal-next-date">
            {race.dateApprox ? <>{p.m}{uiText("-р сар")}</> : <>{p.m}/{p.d}</>}
          </p>
          <p className="cal-next-day">
            {race.dateApprox ? approxWord(race.date) : `${weekday(race.date)}, ${p.y}`}
          </p>
        </div>
        <div className="cal-next-what">
          <h2>{race.title}</h2>
          <p className="cal-next-facts">{[race.details?raceLocation(race.details,lang):race.place, race.distances].filter(Boolean).join(" · ")}</p>
          {race.eventId != null ? (
            <Link className="btn" to="/events/$eventId" params={{eventId: String(race.eventId)}}>
              {uiText("Урилга нээх")}</Link>
          ) : (
            <p className="cal-next-note">{uiText("Бүртгэл нээгдэхээр энд товч гарна.")}</p>
          )}
        </div>
      </div>
    </section>
  );
}

function RaceRow({race,actions}: {race: RaceItem;actions?:ReactNode}) {
  useSiteLanguage();
  const {lang}=useRaceLanguage();
  const p = parts(race.date);
  return (
    <li className="cal-row">
      <div className="cal-day">
        {race.dateApprox ? (
          <span className="cal-day-approx">{approxWord(race.date)}</span>
        ) : (
          <>
            <span className="cal-day-num">{p.d}</span>
            <span className="label">{weekday(race.date)}</span>
          </>
        )}
      </div>
      <div className="cal-what">
        <h3>
          {race.details?raceName(race.details,lang):race.title}
          {race.is7k && <span className="cal-mark"><i aria-hidden="true" />7K</span>}
          {race.isDemo && <DemoChip />}
        </h3>
        <p className="cal-facts">
          {[race.details?raceLocation(race.details,lang):race.place, race.distances].filter(Boolean).join(" · ")}
        </p>
        {race.organizer && <p className="cal-org">{uiText("Зохион байгуулагч: ")}{race.organizer}</p>}
      </div>
      <div className="cal-go">
        {actions}
        {race.is7k && race.eventId != null ? (
          <Link className="link" to="/events/$eventId" params={{eventId: String(race.eventId)}}>
            {uiText("Урилга нээх")}</Link>
        ) : !actions && race.url ? (
          <a className="link" href={race.url} target="_blank" rel="noopener noreferrer">
            {uiText("Зохион байгуулагчийн хуудас")}</a>
        ) : null}
      </div>
    </li>
  );
}

function RunRow({event,actions}: {event: EventItem;actions?:ReactNode}) {
  useSiteLanguage();
  const p = parts(event.startsAt);
  return (
    <li className="cal-row cal-row--run" id={`event-${event.id}`}>
      <div className="cal-day">
        <span className="cal-day-num">{p.d}</span>
        <span className="label">{weekday(event.startsAt)}</span>
      </div>
      <div className="cal-what">
        <h3>
          {event.title}
          <span className="cal-mark cal-mark--quiet"><i aria-hidden="true" />7K</span>
          {event.isDemo && <DemoChip />}
        </h3>
        <p className="cal-facts">
          <time dateTime={event.startsAt}>{time(event.startsAt)}</time> · {event.place} · {fmtKm(event.distanceKm)} {uiText(" км · ")}{fee(event.feeMnt)}
        </p>
      </div>
      <div className="cal-go">
        {actions}
        <Link className="link" to="/events/$eventId" params={{eventId: String(event.id)}}>
          {Date.parse(event.startsAt) <= Date.now() ? uiText("Өнгөрсөн арга хэмжээ") : Date.parse(event.rsvpClosesAt) <= Date.now() ? uiText("RSVP хаагдсан · Үзэх") : uiText("RSVP · Урилга нээх")}
        </Link>
      </div>
    </li>
  );
}

// ── helpers ──────────────────────────────────────────────────────────
const pad = (n: number) => String(n).padStart(2, "0");

const fmtKm = (km: number) => (Number.isInteger(km) ? String(km) : km.toFixed(1));

/** An approximate date: only the month is known (day 15 = the middle of it). */
const approxWord = (date: string) =>
  Number(date.slice(8, 10)) === 15 ? uiText("сарын дундуур") : uiText("өдөр нь тодроогүй");

/** The first 7K race from today on (an approximate one counts for its whole month). */
function nextSevenK(races: RaceItem[]): RaceItem | null {
  const now   = parts(new Date());
  const today = `${now.y}-${pad(now.m)}-${pad(now.d)}`;
  const month = today.slice(0, 7);
  return races.find((r) => r.is7k &&
    (r.dateApprox ? r.date.slice(0, 7) >= month : r.date >= today)) ?? null;
}

/** [1,2,3,5,7,8] → «1–3, 5, 7–8-р сар» */
function monthRanges(ms: number[]): string {
  const out: string[] = [];
  for (let i = 0; i < ms.length; i++) {
    let j = i;
    while (j + 1 < ms.length && ms[j + 1] === ms[j] + 1) j++;
    out.push(j > i ? `${ms[i]}–${ms[j]}` : String(ms[i]));
    i = j;
  }
  return uiText("{0}-р сар", out.join(", "));
}

function readSaved():number[] {try{const value=JSON.parse(localStorage.getItem('7k.saved-races')??'[]');return Array.isArray(value)?value.filter(n=>Number.isInteger(n)&&n>0):[];}catch{return [];}}
