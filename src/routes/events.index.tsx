import {z}                         from "zod";
import {useEffect}                 from "react";
import {useQuery}                  from "@tanstack/react-query";
import {Link, createFileRoute}     from "@tanstack/react-router";
import {listEvents}                from "../server/events";
import {DemoChip, toastError}      from "../components/ui";
import {dayMonth, fee, time, weekday} from "../lib/format";
import type {EventItem}            from "../server/types";

const KINDS = ["all", "weekly", "race"] as const;
type Kind = (typeof KINDS)[number];
const Search = z.object({kind: z.enum(KINDS).optional()});

export const Route = createFileRoute("/events/")({
  validateSearch: (s: Record<string, unknown>): {kind?: Kind} => {
    const r = Search.safeParse(s);
    return r.success ? r.data : {};
  },
  component: EventsPage,
});

const KIND_TABS: {kind: Kind; label: string}[] = [
  {kind: "all", label: "Бүгд"},
  {kind: "weekly", label: "Долоо хоног бүр"},
  {kind: "race", label: "Уралдаан"},
];

const KIND_LABEL: Record<EventItem["kind"], string> = {
  weekly: "Долоо хоног бүр",
  race  : "Уралдаан",
  social: "Уулзалт",
};

const DAY = 24 * 60 * 60 * 1000;

/** «1-д», «3-т» — the place in a line. */
function nth(n: number): string {
  const tens = n % 100, last = n % 10;
  const t = last === 0 ? tens === 10 : [2, 3, 4].includes(last);
  return `${n}-${t ? "т" : "д"}`;
}

const km = (n: number): string => `${Number.isInteger(n) ? n : n.toFixed(1)} км`;

function seatsLine(e: EventItem): string {
  if (e.seatsLeft === 0) return "Дүүрсэн — хүлээлгийн жагсаалт нээлттэй";
  const going = e.goingCount > 0 ? `${e.goingCount} ирнэ` : "Хараахан бүртгүүлсэн хүн алга";
  return e.seatsLeft == null ? going : `${going} · ${e.seatsLeft} суудал үлдсэн`;
}

function myLine(e: EventItem): string | null {
  const my = e.my;
  if (!my) return null;
  if (my.checkedIn) return "Ирц бүртгэгдсэн";
  if (my.status === "going") return "Та бүртгүүлсэн";
  if (my.status === "waitlist") {
    return my.waitlistPosition ? `Хүлээлгийн жагсаалтын ${nth(my.waitlistPosition)}` : "Хүлээлгийн жагсаалтад";
  }
  if (my.status === "maybe") return "Та магадгүй гэсэн";
  if (my.status === "declined") return "Та чадахгүй гэсэн";
  return null;
}

function EventsPage() {
  const {kind = "all"} = Route.useSearch();
  const q = useQuery({queryKey: ["events"], queryFn: () => listEvents()});

  useEffect(() => { if (q.error) toastError(q.error); }, [q.error]);

  const all   = q.data ?? [];
  const shown = kind === "all" ? all : all.filter((e) => e.kind === kind);
  const demo  = shown.some((e) => e.isDemo);

  return (
    <main className="page ev-list">
      <div className="wrap">
        <header className="page-head ev-list-head">
          <p className="label">Арга хэмжээ</p>
          <h1>Дараагийн <i className="serif">гүйлтүүд</i></h1>
          <p className="lead">Бямба бүр 09:00-д гол хаалган дээр, хааяа уралдаан. Урилгаа нээгээд ирэх эсэхээ хэлээрэй.</p>
          <div className="ev-list-tools">
            <nav className="seg" aria-label="Төрөл">
              {KIND_TABS.map((t) => (
                <Link key={t.kind} to="/events" search={t.kind === "all" ? {} : {kind: t.kind}}
                  aria-current={kind === t.kind ? "page" : undefined}>{t.label}</Link>
              ))}
            </nav>
            {demo && <DemoChip />}
          </div>
        </header>

        {q.isPending && (
          <div className="ev-cards" aria-busy="true">
            <div className="ev-ghost ev-ghost--lead"><p className="skeleton">Ачааллаж байна…</p></div>
            <div className="ev-ghost" />
            <div className="ev-ghost" />
          </div>
        )}

        {q.isError && (
          <div className="empty">
            Арга хэмжээг ачаалж чадсангүй.{" "}
            <button type="button" className="link" onClick={() => void q.refetch()}>Дахин ачаалах</button>
          </div>
        )}

        {q.isSuccess && shown.length === 0 && (
          <div className="empty">
            {kind === "all"
              ? "Одоогоор товлосон гүйлт алга. Шинэ урилга удахгүй энд гарна."
              : <>Энэ төрлийн товлосон гүйлт одоогоор алга. <Link className="link" to="/events" search={{}}>Бүх гүйлтийг харах</Link></>}
          </div>
        )}

        {shown.length > 0 && (
          <ul className="ev-cards">
            {shown.map((e, i) => <li key={e.id} className={i === 0 ? "ev-cards-lead" : undefined}><InviteCard e={e} lead={i === 0} /></li>)}
          </ul>
        )}
      </div>
    </main>
  );
}

function InviteCard({e, lead}: {e: EventItem; lead: boolean}) {
  const soon = new Date(e.startsAt).getTime() - Date.now() < 6 * DAY;
  const mine = myLine(e);
  return (
    <Link to="/events/$eventId" params={{eventId: String(e.id)}}
      className={`ev-card${lead ? " ev-card--lead" : ""}`} data-theme={e.theme}>
      <span className="ev-sticker" aria-hidden="true">{e.sticker}</span>
      <p className="label">{lead ? `Дараагийнх · ${KIND_LABEL[e.kind]}` : KIND_LABEL[e.kind]}</p>
      <div className="ev-card-when">
        <time dateTime={e.startsAt} className="ev-card-figure">
          {soon ? `${weekday(e.startsAt)}, ${time(e.startsAt)}` : dayMonth(e.startsAt)}
        </time>
        <span className="label">{soon ? dayMonth(e.startsAt) : `${weekday(e.startsAt)}, ${time(e.startsAt)}`}</span>
      </div>
      <h2 className="ev-card-title">{e.title}</h2>
      <p className="ev-card-place">{e.place}</p>
      <p className="ev-card-meta">{km(e.distanceKm)} · {fee(e.feeMnt)}</p>
      <div className="ev-card-foot">
        <span className="ev-card-count">{seatsLine(e)}</span>
        {mine && <span className="ev-pill">{mine}</span>}
        {e.isDemo && <DemoChip />}
      </div>
    </Link>
  );
}
