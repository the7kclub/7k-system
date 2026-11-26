import {z}                                  from "zod";
import {useEffect}                          from "react";
import {useQuery}                           from "@tanstack/react-query";
import {Link, createFileRoute}              from "@tanstack/react-router";
import {listRaces}                          from "../server/calendar";
import {listEvents}                         from "../server/events";
import type {EventItem, RaceItem}           from "../server/types";
import {DemoChip, toastError}               from "../components/ui";
import {fee, parts, time, weekday}          from "../lib/format";

const THIS_YEAR = parts(new Date()).y;
const YEARS     = [THIS_YEAR, THIS_YEAR + 1];

export const Route = createFileRoute("/calendar")({
  validateSearch : z.object({
    year : z.number().int().min(2000).max(2100).optional().catch(undefined),
    show : z.enum(["all", "7k"]).optional().catch(undefined),
  }),
  component      : CalendarPage,
});

// ── one row of the calendar: a race, or a weekly 7K run ──────────────
type Row =
  | {kind: "race"; m: number; sortKey: string; race: RaceItem}
  | {kind: "run"; m: number; sortKey: string; event: EventItem};

function CalendarPage() {
  const search = Route.useSearch();
  const year   = search.year && YEARS.includes(search.year) ? search.year : THIS_YEAR;
  const show   = search.show ?? "all";

  const races  = useQuery({
    queryKey : ["races", year],
    queryFn  : () => listRaces({data: {year}}),
  });
  const events = useQuery({
    queryKey : ["events"],
    queryFn  : () => listEvents(),
  });
  useEffect(() => { if (races.error) toastError(races.error); }, [races.error]);
  useEffect(() => { if (events.error) toastError(events.error); }, [events.error]);

  const raceList  = races.data ?? [];
  const linkedIds = new Set(raceList.map((r) => r.eventId).filter((id): id is number => id != null));
  const runs      = (events.data ?? []).filter((e) =>
    e.kind !== "race" && !linkedIds.has(e.id) && parts(e.startsAt).y === year);
  const shown     = raceList.filter((r) => show === "all" || r.is7k);

  const rows: Row[] = [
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

  const months = Array.from({length: 12}, (_, i) => i + 1);
  const byMonth = months.map((m) => ({m, rows: rows.filter((r) => r.m === m)}));
  const empty   = byMonth.filter((x) => x.rows.length === 0).map((x) => x.m);
  const isDemo  = shown.some((r) => r.isDemo) || runs.some((e) => e.isDemo);
  const next    = nextSevenK(raceList);
  const loading = races.isPending || events.isPending;

  return (
    <main className="page cal">
      <div className="wrap page-head">
        <div className="cal-headline">
          <p className="label">Календарь</p>
          {isDemo && <DemoChip />}
        </div>
        <h1>Монголын гүйлтийн <span className="serif">календарь</span></h1>
        <p className="lead">7K-ийн уралдаан, бямба гарагийн гүйлт, Монголд болох бусад уралдаан — нэг дор, сар сараар.</p>
        <div className="cal-filters">
          <nav className="seg" aria-label="Он">
            {YEARS.map((y) => (
              <Link key={y} to="/calendar" search={{year: y, show}}
                aria-current={y === year ? "page" : undefined}>{y}</Link>
            ))}
          </nav>
          <nav className="seg" aria-label="Юуг харуулах">
            <Link to="/calendar" search={{year, show: "all"}}
              aria-current={show === "all" ? "page" : undefined}>Бүх уралдаан</Link>
            <Link to="/calendar" search={{year, show: "7k"}}
              aria-current={show === "7k" ? "page" : undefined}>Зөвхөн 7K</Link>
          </nav>
        </div>
      </div>

      {next && <NextRace race={next} />}

      <section className="cal-year" aria-label={`${year} оны календарь`}>
        <div className="wrap">
          {loading ? (
            <p className="skeleton">Ачааллаж байна…</p>
          ) : rows.length === 0 ? (
            <div className="empty">
              <p>{year} онд {show === "7k" ? "7K-ийн" : ""} уралдаан одоогоор бүртгэгдээгүй байна.</p>
              <p className="cal-empty-do">
                {show === "7k"
                  ? <Link className="link" to="/calendar" search={{year, show: "all"}}>Бүх уралдааныг харах</Link>
                  : <Link className="link" to="/events">Ойрын гүйлтүүдийг харах</Link>}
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
              {empty.length > 0 && (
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
    <section className="band band--field cal-next" aria-label="Дараагийн 7K уралдаан">
      <div className="wrap cal-next-grid">
        <div className="cal-next-when">
          <p className="label">Дараагийн 7K уралдаан</p>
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
              Уралдаанд бүртгүүлэх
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
        </h3>
        <p className="cal-facts">
          {[race.place, race.distances].filter(Boolean).join(" · ")}
        </p>
        {race.organizer && <p className="cal-org">Зохион байгуулагч: {race.organizer}</p>}
      </div>
      <div className="cal-go">
        {race.is7k && race.eventId != null ? (
          <Link className="link" to="/events/$eventId" params={{eventId: String(race.eventId)}}>
            Уралдаанд бүртгүүлэх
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
    <li className="cal-row cal-row--run">
      <div className="cal-day">
        <span className="cal-day-num">{p.d}</span>
        <span className="label">{weekday(event.startsAt)}</span>
      </div>
      <div className="cal-what">
        <h3>
          {event.title}
          <span className="cal-mark cal-mark--quiet"><i aria-hidden="true" />7K</span>
        </h3>
        <p className="cal-facts">
          <time dateTime={event.startsAt}>{time(event.startsAt)}</time> · {event.place} · {fmtKm(event.distanceKm)} км · {fee(event.feeMnt)}
        </p>
      </div>
      <div className="cal-go">
        <Link className="link" to="/events/$eventId" params={{eventId: String(event.id)}}>
          Урилгыг нээх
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
