import {z}                                  from "zod";
import {useEffect, useRef}                          from "react";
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

const THIS_YEAR = parts(new Date()).y;
const YEARS     = [THIS_YEAR, THIS_YEAR + 1];

export const Route = createFileRoute("/calendar")({
  validateSearch : z.object({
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
  const search = Route.useSearch();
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
    queryKey : ["races", year],
    queryFn  : () => listRaces({data: {year}}),
  });
  const events = useQuery({
    queryKey : ["events", "public"],
    queryFn  : () => listPublicEvents(),
    refetchInterval: 30000,
  });
  useEffect(() => { if (races.error) toastError(races.error); }, [races.error]);
  useEffect(() => { if (events.error) toastError(events.error); }, [events.error]);

  const eventList = events.data ?? [];
  const years = [...new Set([...YEARS, year, ...eventList.map(e => parts(e.startsAt).y)])].sort((a,b) => a-b);
  const {races: raceList, runs} = calendarSources(races.data ?? [], eventList, year);
  const shown     = raceList.filter((r) => show === "all" || r.is7k);

  const allRows: Row[] = [
    ...shown.map((race): Row => ({
      kind: "race", m: parts(race.date).m, race,
      sortKey: race.dateApprox ? `${race.date.slice(0, 8)}15~` : `${race.date}~`,
    })),
    ...runs.map((event): Row => {
      const p = parts(event.startsAt);
      return {kind: "run", m: p.m, event,
        sortKey: `${p.y}-${pad(p.m)}-${pad(p.d)} ${p.hh}:${p.mm}`};
    }),
  ].sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  const terms = q.normalize("NFKC").trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const rows = allRows.filter(row => {
    const text = row.kind === "race"
      ? [row.race.title, row.race.place, row.race.organizer, row.race.distances, row.race.date, row.race.is7k ? "7k 7к" : ""].join(" ")
      : [row.event.title, row.event.place, `${row.event.distanceKm} км`, row.event.startsAt, "7k 7к"].join(" ");
    const haystack = text.normalize("NFKC").toLocaleLowerCase();
    return terms.every(term => haystack.includes(term));
  });

  const months = Array.from({length: 12}, (_, i) => i + 1);
  const byMonth = months.map((m) => ({m, rows: rows.filter((r) => r.m === m)}));
  const empty   = byMonth.filter((x) => x.rows.length === 0).map((x) => x.m);
  const isDemo  = rows.some(row => row.kind === "race" ? row.race.isDemo : row.event.isDemo);
  const eventRaces: RaceItem[] = runs.filter(e => e.kind === "race").map(e => {
    const p = parts(e.startsAt);
    return {id: e.id, title: e.title, date: `${p.y}-${pad(p.m)}-${pad(p.d)}`, dateApprox: false,
      place: e.place, distances: `${e.distanceKm} км`, organizer: "7K", url: null, is7k: true, eventId: e.id, isDemo: e.isDemo};
  });
  const next = terms.length ? null : nextSevenK([...shown, ...eventRaces].sort((a,b) => a.date.localeCompare(b.date)));
  const loading = races.isPending || events.isPending;
  const failed  = races.isError || events.isError;
  const hash = useLocation({select: location => location.hash});
  const linkedEvent = /^event-\d+$/.test(hash) ? eventList.find(e=>String(e.id)===hash.slice(6)) : undefined;
  const activeMonth = search.month ?? (linkedEvent&&parts(linkedEvent.startsAt).y===year?parts(linkedEvent.startsAt).m:parts(new Date()).m);
  const month = `${year}-${pad(activeMonth)}`;
  const dayOf = (row:Row):string|null => row.kind === "race" ? row.race.dateApprox ? null : row.race.date : (()=>{const p=parts(row.event.startsAt);return `${p.y}-${pad(p.m)}-${pad(p.d)}`;})();
  const marks:CalendarMark[] = rows.flatMap(row=>{const date=dayOf(row);return date?[{id:`${row.kind}-${row.kind==="race"?row.race.id:row.event.id}`,date,title:row.kind==="race"?row.race.title:row.event.title,kind:row.kind==="race"?"road":"trail"}]:[];});
  const dayRows=search.day?rows.filter(row=>dayOf(row)===search.day):[];
  const approxRows=rows.filter(row=>row.kind==="race"&&row.race.dateApprox&&row.m===activeMonth);
  const changeMonth=(value:string)=>{const [y,m]=value.split("-").map(Number);if(y<2000||y>2100)return;void navigate({search:prev=>({...prev,year:y===THIS_YEAR?undefined:y,month:m,day:undefined}),hash:"",resetScroll:false});};
  const closeDay=()=>{void navigate({search:prev=>({...prev,day:undefined}),resetScroll:false});requestAnimationFrame(()=>trigger.current?.isConnected&&trigger.current.focus());};
  useEffect(() => {
    if(loading||failed||!linkedEvent)return;
    const p=parts(linkedEvent.startsAt),date=`${p.y}-${pad(p.m)}-${pad(p.d)}`;
    const el=view==="list"?document.getElementById(hash):document.querySelector<HTMLElement>(`.cal [data-date="${date}"]`);
    el?.scrollIntoView({block:"center",behavior:"instant"});if(view==="calendar")el?.focus({preventScroll:true});
  }, [hash,loading,failed,year,view,month]);

  return (
    <main className="page cal">
      <header className="wrap cal-compact-heading"><h1>Календарь</h1>{isDemo&&<DemoChip/>}<Link className="rc-text-link" to="/races">Уралдааны хуанли ↗</Link><button className="rc-button" type="button" aria-expanded={search.find==="1"} onClick={()=>void navigate({search:prev=>({...prev,find:prev.find?undefined:"1"}),resetScroll:false})}>Хайх</button></header>
      {search.find==="1"&&<StreamSearch value={q} onChange={changeQuery} onSubmit={()=>document.getElementById("cal-results")?.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"})}/>}
      <div className="wrap cal-tools">
       <nav className="cal-switch" aria-label="Календарийн харагдац"><Link to="/calendar" search={{...search,view:undefined,day:undefined}} activeOptions={{exact:true}} resetScroll={false} aria-current={view==="calendar"?"page":undefined}>ХУАНЛИ</Link><Link to="/calendar" search={{...search,view:"list",day:undefined}} activeOptions={{exact:true}} resetScroll={false} aria-current={view==="list"?"page":undefined}>ЖАГСААЛТ</Link></nav>
       <Select label="Он" value={year} options={years.map(y=>({value:y,label:String(y)}))} onChange={y=>void navigate({search:prev=>({...prev,year:y===THIS_YEAR?undefined:y,day:undefined}),hash:"",resetScroll:false})}/>
       <nav className="cal-switch" aria-label="Юуг харуулах"><Link to="/calendar" search={{...search,show:undefined,day:undefined}} activeOptions={{exact:true}} resetScroll={false} aria-current={show==="all"?"page":undefined}>Бүх гараа</Link><Link to="/calendar" search={{...search,show:"7k",day:undefined}} activeOptions={{exact:true}} resetScroll={false} aria-current={show==="7k"?"page":undefined}>Зөвхөн 7K</Link></nav>
       {q&&<div className="cal-query-summary"><span>«{q}»</span><button className="link" type="button" onClick={()=>changeQuery("")}>Цэвэрлэх</button></div>}
      </div>
      {view==="calendar"&&<section className="wrap cal-month-view" id="cal-results" tabIndex={-1} aria-label={view==="calendar"?"Сарын хуанли":"Жилийн жагсаалт"}>
       {loading?<p className="skeleton" role="status">Ачааллаж байна…</p>:failed?<div className="empty"><p>Календарийг ачаалж чадсангүй.</p><button className="rc-button" onClick={()=>{void races.refetch();void events.refetch();}}>Дахин ачаалах</button></div>:view==="calendar"?<>
        <MonthCalendar month={month} items={marks} selectedDay={search.day} onMonthChange={changeMonth} onSelectDay={(day,el)=>{trigger.current=el;void navigate({search:prev=>({...prev,day}),resetScroll:false});}}/>
        {!marks.some(mark=>mark.date.startsWith(month))&&<p className="cal-month-empty">{q?"Энэ сарын хайлтад тохирох гараа олдсонгүй.":"Энэ сард яг өдөр нь товлогдсон гараа алга."}</p>}
        {approxRows.length>0&&<div className="cal-approx"><h2>Өдөр нь тодроогүй</h2><ul className="cal-rows">{approxRows.map(row=>row.kind==="race"&&<RaceRow key={row.race.id} race={row.race}/>)}</ul></div>}
       </>:null}
      </section>}
      {view==="list"&&next&&<NextRace race={next}/>}
      {view==="list"&&      <section className="cal-year" id="cal-results" tabIndex={-1} aria-label={`${year} оны календарь`}>
        <div className="wrap">
          <div className="cal-results-head"><h2>{year}<span> оны замууд</span></h2><p aria-live="polite">{loading ? "Гараануудыг цуглуулж байна…" : q.trim() ? `«${q.trim()}» · ${rows.length} гараа` : "Уралдаан · Клубын гүйлт · Уулзалт"}</p></div>
          {loading ? (
            <p className="skeleton">Ачааллаж байна…</p>
          ) : failed ? (
            <div className="empty"><p>Календарийг ачаалж чадсангүй.</p><button type="button" className="btn btn-quiet" onClick={() => {void races.refetch(); void events.refetch();}}>Дахин ачаалах</button></div>
          ) : rows.length === 0 ? (
            <div className="empty">
              <p>{q.trim() ? "Таны хайлтад тохирох гараа олдсонгүй." : `${year} онд ${show === "7k" ? "7K-ийн " : ""}гүйлт, уралдаан одоогоор бүртгэгдээгүй байна.`}</p>
              <p className="cal-empty-do">
                {q.trim() ? <button type="button" className="link" onClick={() => changeQuery("")}>Хайлтыг цэвэрлэх</button> : show === "7k"
                  ? <Link className="link" to="/calendar" search={{year, show: "all"}}>Бүх уралдааныг харах</Link>
                  : <Link className="link" to="/events" search={{view: "upcoming"}}>Ойрын гүйлтүүдийг харах</Link>}
              </p>
            </div>
          ) : (
            <>
              {byMonth.filter((x) => x.rows.length > 0).map(({m, rows}) => (
                <section key={m} className="cal-month" aria-label={`${m}-р сар`}>
                  <h2 className="cal-month-head">
                    <span className="cal-month-num">{m}</span>
                    <span className="cal-month-word">-р сар</span>
                  </h2>
                  <ol className="cal-rows">
                    {rows.map((r) => r.kind === "race"
                      ? <RaceRow key={`r${r.race.id}`} race={r.race} />
                      : <RunRow key={`e${r.event.id}`} event={r.event} />)}
                  </ol>
                </section>
              ))}
              {!terms.length && empty.length > 0 && (
                <p className="cal-quiet-months">
                  <span className="label">Төлөвлөгдөөгүй</span>
                  <span>{monthRanges(empty)} — одоогоор гүйлт, уралдаан бүртгэгдээгүй.</span>
                </p>
              )}
            </>
          )}
        </div>
      </section>}
      {search.day&&view==="calendar"&&!loading&&!failed&&<RaceDialog label={search.day} onClose={closeDay}>{dayRows.length?<ul className="cal-day-items">{dayRows.map(row=>row.kind==="race"?<RaceRow key={`r${row.race.id}`} race={row.race}/>:<RunRow key={`e${row.event.id}`} event={row.event}/>)}</ul>:<p>Энэ өдөр товлосон гараа алга.</p>}</RaceDialog>}
    </main>
  );
}

// ── the next 7K race, as one large statement on the brand blue ─────────
function NextRace({race}: {race: RaceItem}) {
  const p = parts(race.date);
  return (
    <section className="cal-next" aria-label="Дараагийн 7K уралдаан">
      <div className="wrap cal-next-grid">
        <div className="cal-next-when">
          <p className="label">Дараагийн 7K уралдаан</p>
          {race.isDemo && <DemoChip />}
          <p className="cal-next-date">
            {race.dateApprox ? <>{p.m}-р сар</> : <>{p.m}/{p.d}</>}
          </p>
          <p className="cal-next-day">
            {race.dateApprox ? approxWord(race.date) : `${weekday(race.date)}, ${p.y}`}
          </p>
        </div>
        <div className="cal-next-what">
          <h2>{race.title}</h2>
          <p className="cal-next-facts">{[race.place, race.distances].filter(Boolean).join(" · ")}</p>
          {race.eventId != null ? (
            <Link className="btn" to="/events/$eventId" params={{eventId: String(race.eventId)}}>
              Урилга нээх
            </Link>
          ) : (
            <p className="cal-next-note">Бүртгэл нээгдэхээр энд товч гарна.</p>
          )}
        </div>
      </div>
    </section>
  );
}

function RaceRow({race}: {race: RaceItem}) {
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
          {race.title}
          {race.is7k && <span className="cal-mark"><i aria-hidden="true" />7K</span>}
          {race.isDemo && <DemoChip />}
        </h3>
        <p className="cal-facts">
          {[race.place, race.distances].filter(Boolean).join(" · ")}
        </p>
        {race.organizer && <p className="cal-org">Зохион байгуулагч: {race.organizer}</p>}
      </div>
      <div className="cal-go">
        {race.is7k && race.eventId != null ? (
          <Link className="link" to="/events/$eventId" params={{eventId: String(race.eventId)}}>
            Урилга нээх
          </Link>
        ) : race.url ? (
          <a className="link" href={race.url} target="_blank" rel="noopener noreferrer">
            Зохион байгуулагчийн хуудас
          </a>
        ) : null}
      </div>
    </li>
  );
}

function RunRow({event}: {event: EventItem}) {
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
          <time dateTime={event.startsAt}>{time(event.startsAt)}</time> · {event.place} · {fmtKm(event.distanceKm)} км · {fee(event.feeMnt)}
        </p>
      </div>
      <div className="cal-go">
        <Link className="link" to="/events/$eventId" params={{eventId: String(event.id)}}>
          {Date.parse(event.startsAt) <= Date.now() ? "Өнгөрсөн арга хэмжээ" : Date.parse(event.rsvpClosesAt) <= Date.now() ? "RSVP хаагдсан · Үзэх" : "RSVP · Урилга нээх"}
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
  Number(date.slice(8, 10)) === 15 ? "сарын дундуур" : "өдөр нь тодроогүй";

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
  return `${out.join(", ")}-р сар`;
}
