import {useState} from "react";
import {EventInbox} from "../components/EventInbox";
import {AnimatedSegments} from "../components/AnimatedSegments";
import {useLanguage as useSiteLanguage, translate as uiText} from "../lib/i18n";
import {z} from "zod";
import {useQuery} from "@tanstack/react-query";
import {Link, createFileRoute} from "@tanstack/react-router";
import {listPublicEvents} from "../server/events";
import {Select} from "../components/ui";
import {useAuth} from "../lib/auth";
import {eventPhase} from "../lib/event-state";
import {useEventClock} from "../lib/useEventClock";
import {fee, fullDate, time} from "../lib/format";
import type {EventItem} from "../server/types";

const KINDS = ["all", "weekly", "race", "social"] as const;
const KIND_LABEL = {get all(){return uiText("Бүх төрөл");}, get weekly(){return uiText("Клубын гүйлт");}, get race(){return uiText("Уралдаан");}, get social(){return uiText("Уулзалт");}};
export const Route = createFileRoute("/events/")({
  validateSearch: z.object({
    kind: z.enum(KINDS).optional().catch(undefined),
    view: z.enum(["past", "upcoming"]).optional().catch(undefined),
  }),
  component: EventsPage,
});

function EventsPage() {
  useSiteLanguage();
  const {kind = "all", view = "upcoming"} = Route.useSearch();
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
        <div className="ev-eyebrow"><p className="label">{uiText("7K · Эвентүүд")}</p><Link className="ev-glass-button" to="/calendar" search={{show: "7k"}}>{uiText("Календарь ↗")}</Link></div>
        <h1>{uiText("Хамтдаа ")}<i className="serif">{uiText("нэг замд.")}</i></h1>
        <p className="lead">{uiText("Өнгөрсөн мөчүүдээ үз. Дараагийн эвентэд нэгд.")}</p>
        {staff && <div className="ev-host-tools" aria-label={uiText("Зохион байгуулагчийн үйлдлүүд")}><span className="label">{uiText("Зохион байгуулагч · 7K")}</span><Link className="ev-glass-button" to="/admin" search={{tab: "events", edit: "new"}}>{uiText("Эвент нэмэх")}</Link><Link className="ev-glass-button" to="/admin" search={{tab: "events"}}>{uiText("Удирдах")}</Link></div>}
        <div className="ev-list-tools">
          <AnimatedSegments className="ev-view-switch" label={uiText("Эвентийн хугацаа")}>
            <Link to="/events" search={{view:"past",kind: kind === "all" ? undefined : kind}} activeOptions={{exact: true, explicitUndefined:true}} resetScroll={false} aria-current={view === "past" ? "page" : undefined}>{uiText("Өнгөрсөн ")}<span>{all.filter(e => !future(e)).length}</span></Link>
            <Link to="/events" search={{view: "upcoming", kind: kind === "all" ? undefined : kind}} activeOptions={{exact: true, explicitUndefined:true}} resetScroll={false} aria-current={view === "upcoming" ? "page" : undefined}>{uiText("Удахгүй ")}<span>{all.filter(future).length}</span></Link>
          </AnimatedSegments>
          <Select label={uiText("Эвентийн төрөл")} value={kind} options={KINDS.map(k => ({value: k, label: KIND_LABEL[k]}))} onChange={k => void navigate({search: prev => ({...prev, kind: k === "all" ? undefined : k}), resetScroll: false})} />
        </div>
      </header>
      <EventInbox/>
      {q.isPending ? <p className="skeleton" role="status">{uiText("Эвентүүдийг ачаалж байна…")}</p>
        : q.isError ? <div className="empty"><p>{uiText("Эвентүүдийг ачаалж чадсангүй.")}</p><button className="ev-glass-button" type="button" onClick={() => void q.refetch()}>{uiText("Дахин ачаалах")}</button></div>
        : !shown.length ? <div className="empty"><p>{view === "past" ? uiText("Өнгөрсөн эвент одоогоор алга.") : uiText("Удахгүй болох эвент одоогоор алга.")}</p><Link className="ev-glass-button" to="/events" search={{view: view === "past" ? "upcoming" : "past"}}> {view === "past" ? uiText("Удахгүй болохыг үзэх") : uiText("Өнгөрснийг үзэх")} →</Link></div>
        : <ul className="ev-archive-cards">{shown.map(e => <li key={e.id}><EventCard e={e} now={now} /></li>)}</ul>}
    </div>
  </main>;
}

function EventCard({e, now}: {e: EventItem; now: number}) {
  useSiteLanguage();
  const [failedCover,setFailedCover]=useState<string|null>(null);
  const phase=eventPhase(e.startsAt,e.rsvpClosesAt,now);
  const state=e.cancelledAt?"cancelled":phase;
  const status=e.cancelledAt?uiText("Цуцлагдсан"):phase==="past"?uiText("Өнгөрсөн"):phase==="closed"?uiText("Бүртгэл хаагдсан"):uiText("Бүртгэл нээлттэй");
  const showCover=!!e.coverUrl&&failedCover!==e.coverUrl;
  return <Link className="ev-archive-card" to="/events/$eventId" params={{eventId:String(e.id)}}>
    <div className="ev-archive-art">
      {showCover?<img src={e.coverUrl!} alt="" loading="lazy" decoding="async" onError={()=>setFailedCover(e.coverUrl)}/>:<p className="ev-cover-empty">{e.coverUrl?uiText("Зураг ачаалж чадсангүй."):uiText("Нүүр зураггүй")}</p>}
    </div>
    <div className="ev-archive-body">
      <div className="ev-archive-topline"><span className="ev-archive-kind">{KIND_LABEL[e.kind]}</span><span className="ev-archive-status" data-state={state}>{status}</span></div>
      <p className="ev-archive-date"><time dateTime={e.startsAt}>{fullDate(e.startsAt)} · {time(e.startsAt)}</time></p>
      <h2>{e.title}</h2>
      <p className="ev-archive-place">{e.place}</p>
      <dl className="ev-archive-facts">
        {e.distanceKm>0&&<div><dt>{uiText("Зай")}</dt><dd>{e.distanceKm} {uiText("км")}</dd></div>}
        <div><dt>{uiText("Хураамж")}</dt><dd>{fee(e.feeMnt)}</dd></div>
      </dl>
      {e.my?.status&&<p className="ev-archive-mine">{{going:uiText("Та бүртгүүлсэн"),pending:uiText("Зөвшөөрөл хүлээж байна"),waitlist:uiText("Хүлээлгийн жагсаалт"),maybe:uiText("Магадгүй"),declined:uiText("Ирэхгүй")}[e.my.status]}</p>}
      <div className="ev-archive-foot">{e.countsVisible!==false&&<span className="ev-archive-count">{phase==="past"?uiText("{0} хүн бүртгүүлсэн",e.goingCount):uiText("{0} хүн ирнэ",e.goingCount)}</span>}<span className="ev-archive-open">{uiText("Дэлгэрэнгүй")}</span></div>
    </div>
  </Link>;
}
