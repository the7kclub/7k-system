import {z}                                  from "zod";
import {useEffect}                          from "react";
import {useQuery}                           from "@tanstack/react-query";
import {Link, createFileRoute, useLocation}              from "@tanstack/react-router";
import {listRaces}                          from "../server/calendar";
import {listPublicEvents}                         from "../server/events";
import type {EventItem, RaceItem}           from "../server/types";
import {DemoChip, toastError}               from "../components/ui";
import {fee, parts, time, weekday}          from "../lib/format";
import {calendarSources} from "../lib/calendar-events";
import {StreamSearch}                      from "../components/StreamSearch";

const THIS_YEAR = parts(new Date()).y;
const YEARS     = [THIS_YEAR, THIS_YEAR + 1];

export const Route = createFileRoute("/calendar")({
  validateSearch : z.object({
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
  useEffect(() => {
    if (loading || failed || !/^event-\d+$/.test(hash)) return;
    document.getElementById(hash)?.scrollIntoView({block: "center", behavior: "instant"});
  }, [hash, loading, failed, year]);

  return (
    <main className="page cal">
      <header className="cal-hero">
        <div className="wrap cal-intro">
        <div className="cal-headline">
          <p className="label">Монголын гүйлтийн календарь</p>
          {isDemo && <DemoChip />}
        </div>
        <h1>Дараагийн <span className="serif">гараагаа ол.</span></h1>
        <p className="cal-intro-lead">Хотын замаас уулын жим хүртэл.<br /> Таны дараагийн гүйлт энд бий.</p>
        </div>
        <StreamSearch value={q} onChange={changeQuery} onSubmit={() => {
          const results = document.getElementById("cal-results");
          results?.focus({preventScroll: true});
          results?.scrollIntoView({behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start"});
        }} />
        <div className="wrap cal-tools">
          <div className="cal-filters">
          <nav className="cal-switch" aria-label="Он">
            {years.map((y) => (
              <Link key={y} to="/calendar" search={{year: y === THIS_YEAR ? undefined : y, show: show === "all" ? undefined : show, q: q || undefined}} activeOptions={{exact: true}} resetScroll={false}
                aria-current={y === year ? "page" : undefined}>{y}</Link>
            ))}
          </nav>
          <nav className="cal-switch" aria-label="Юуг харуулах">
            <Link to="/calendar" search={{year: year === THIS_YEAR ? undefined : year, q: q || undefined}} activeOptions={{exact: true}} resetScroll={false}
              aria-current={show === "all" ? "page" : undefined}>Бүх гараа</Link>
            <Link to="/calendar" search={{year: year === THIS_YEAR ? undefined : year, show: "7k", q: q || undefined}} activeOptions={{exact: true}} resetScroll={false}
              aria-current={show === "7k" ? "page" : undefined}>Зөвхөн 7K</Link>
          </nav>
          </div>
          <a className="cal-result-link" href="#cal-results">{loading ? "Ачааллаж байна…" : `${rows.length} гараа`} <span aria-hidden="true">↓</span></a>
        </div>
      </header>

      {next && <NextRace race={next} />}

      <section className="cal-year" id="cal-results" tabIndex={-1} aria-label={`${year} оны календарь`}>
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
      </section>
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
