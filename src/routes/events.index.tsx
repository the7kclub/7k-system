import {z} from "zod";
import {useQuery} from "@tanstack/react-query";
import {Link, createFileRoute} from "@tanstack/react-router";
import {listPublicEvents} from "../server/events";
import {DemoChip, Select} from "../components/ui";
import {useAuth} from "../lib/auth";
import {eventPhase} from "../lib/event-state";
import {useEventClock} from "../lib/useEventClock";
import {dayMonth, fee, parts, time} from "../lib/format";
import type {EventItem} from "../server/types";

const KINDS = ["all", "weekly", "race", "social"] as const;
const KIND_LABEL = {all: "Бүх төрөл", weekly: "Клубын гүйлт", race: "Уралдаан", social: "Уулзалт"};
export const Route = createFileRoute("/events/")({
  validateSearch: z.object({
    kind: z.enum(KINDS).optional().catch(undefined),
    view: z.enum(["past", "upcoming"]).optional().catch(undefined),
  }),
  component: EventsPage,
});

function EventsPage() {
  const {kind = "all", view = "past"} = Route.useSearch();
  const navigate = Route.useNavigate();
  const {user} = useAuth();
  const staff = user?.role === "admin" || user?.role === "organizer";
  const now = useEventClock();
  const q = useQuery({queryKey: ["events", "public"], queryFn: () => listPublicEvents(), refetchInterval: 30000});
  const all = q.data ?? [];
  const future = (e: EventItem) => Date.parse(e.startsAt) > now;
  const shown = all.filter(e => (view === "upcoming" ? future(e) : !future(e)) && (kind === "all" || e.kind === kind))
    .sort((a, b) => (view === "upcoming" ? 1 : -1) * (Date.parse(a.startsAt) - Date.parse(b.startsAt)) || a.id - b.id);
  return <main className="page ev-list ev-experience">
    <div className="wrap">
      <header className="page-head ev-list-head">
        <div className="ev-eyebrow"><p className="label">7K · Арга хэмжээ</p><Link className="ev-glass-button" to="/calendar" search={{show: "7k"}}>Календарь ↗</Link></div>
        <h1>Хамтдаа <i className="serif">нэг замд.</i></h1>
        <p className="lead">Өнгөрсөн мөчүүдээ үз. Дараагийн гүйлтэд нэгд.</p>
        {staff && <div className="ev-host-tools" aria-label="Зохион байгуулагчийн үйлдлүүд"><span className="label">Зохион байгуулагч · 7K</span><Link className="ev-glass-button" to="/admin" search={{tab: "events", edit: "new"}}>Арга хэмжээ нэмэх</Link><Link className="ev-glass-button" to="/admin" search={{tab: "events"}}>Удирдах</Link></div>}
        <div className="ev-list-tools">
          <nav className="ev-view-switch" aria-label="Арга хэмжээний хугацаа">
            <Link to="/events" search={{view:undefined,kind: kind === "all" ? undefined : kind}} activeOptions={{exact: true, explicitUndefined:true}} resetScroll={false} aria-current={view === "past" ? "page" : undefined}>Өнгөрсөн <span>{all.filter(e => !future(e)).length}</span></Link>
            <Link to="/events" search={{view: "upcoming", kind: kind === "all" ? undefined : kind}} activeOptions={{exact: true, explicitUndefined:true}} resetScroll={false} aria-current={view === "upcoming" ? "page" : undefined}>Удахгүй <span>{all.filter(future).length}</span></Link>
          </nav>
          <Select label="Арга хэмжээний төрөл" value={kind} options={KINDS.map(k => ({value: k, label: KIND_LABEL[k]}))} onChange={k => void navigate({search: prev => ({...prev, kind: k === "all" ? undefined : k}), resetScroll: false})} />
        </div>
      </header>
      {q.isPending ? <p className="skeleton" role="status">Арга хэмжээг ачаалж байна…</p>
        : q.isError ? <div className="empty"><p>Арга хэмжээг ачаалж чадсангүй.</p><button className="ev-glass-button" type="button" onClick={() => void q.refetch()}>Дахин ачаалах</button></div>
        : !shown.length ? <div className="empty"><p>{view === "past" ? "Өнгөрсөн арга хэмжээ одоогоор алга." : "Удахгүй болох арга хэмжээ одоогоор алга."}</p><Link className="ev-glass-button" to="/events" search={{view: view === "past" ? "upcoming" : undefined}}> {view === "past" ? "Удахгүй болохыг үзэх" : "Өнгөрснийг үзэх"} →</Link></div>
        : <ul className="ev-archive-cards">{shown.map(e => <li key={e.id}><EventCard e={e} now={now} /></li>)}</ul>}
    </div>
  </main>;
}

function EventCard({e, now}: {e: EventItem; now: number}) {
  const phase = eventPhase(e.startsAt, e.rsvpClosesAt, now);
  return <Link className="ev-archive-card" to="/events/$eventId" params={{eventId: String(e.id)}}>
    <div className="ev-archive-art" data-theme={e.theme}>
      {e.coverUrl ? <img src={e.coverUrl} alt="" loading="lazy" /> : <><span className="ev-archive-orbit" aria-hidden="true" /><span className="ev-archive-sticker" aria-hidden="true">{e.sticker || "🏃"}</span><span className="ev-archive-word" aria-hidden="true">7K</span></>}
      <span className="ev-archive-status">{phase === "past" ? "Өнгөрсөн" : phase === "closed" ? "RSVP хаагдсан" : "RSVP нээлттэй"}</span>
    </div>
    <div className="ev-archive-body"><p className="label"><time dateTime={e.startsAt}>{parts(e.startsAt).y} · {dayMonth(e.startsAt)} · {time(e.startsAt)}</time></p>
      <h2>{e.title}</h2><p className="muted">{e.place}</p><p className="ev-archive-meta">{KIND_LABEL[e.kind]} · {e.distanceKm} км · {fee(e.feeMnt)}</p>
      <div className="ev-archive-foot"><span>{phase === "past" ? `${e.goingCount} хүн бүртгүүлсэн` : `${e.goingCount} хүн ирнэ`}</span><span aria-hidden="true">↗</span></div>
      {e.isDemo && <DemoChip />}
    </div>
  </Link>;
}
