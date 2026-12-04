import {ClubGlyph} from "../components/ClubGlyph";
import {glyphLabel} from "../lib/club-glyphs";
import {EventRsvpForm} from "../components/EventRsvpForm";
import {EventDiscussion} from "../components/EventDiscussion";
import {EventNotificationPreference} from "../components/EventInbox";
import {experienceOf} from "../lib/event-options";
import {buildCombinedIcs} from "../lib/races/ics";
import {MemberLink,MemberAvatar} from "../components/MemberBasics";
import {EventAlbumLink} from "../components/ClubMemories";
import {useLanguage as useSiteLanguage, translate as uiText, getLanguage} from "../lib/i18n";
import {z}                                   from "zod";
import {useEffect, useRef, useState, type FormEvent} from "react";
import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import {Link, createFileRoute}               from "@tanstack/react-router";
import {
  cancelRsvp, checkIn, getEvent, rsvp, toggleReaction,
} from "../server/events";
import {Confirm, toast, toastError} from "../components/ui";
import {RaceDialog} from "../components/races/RaceDialog";
import {Avatar} from "../components/Avatar";
import {eventPhase} from "../lib/event-state";
import {useEventClock} from "../lib/useEventClock";
import {burst}                               from "../components/Confetti";
import {useAuth, useLoginGate}               from "../lib/auth";
import {dayMonth, fullDay, mapLink, mnt, parts, time} from "../lib/format";
import type {EventDetail, EventGuest, EventItem} from "../server/types";

const Search = z.object({guests: z.enum(["all"]).optional(),before:z.coerce.number().int().positive().optional()});

export const Route = createFileRoute("/events/$eventId")({
  validateSearch: (s: Record<string, unknown>): {guests?: "all";before?:number} => {
    const r = Search.safeParse(s);
    return r.success ? r.data : {};
  },
  component: InvitePage,
});

type Answer = "going" | "maybe" | "declined";
type Emoji  = Parameters<typeof toggleReaction>[0]["data"]["emoji"];

const KIND_LABEL: Record<EventItem["kind"], string> = {
  get weekly(){return uiText("Долоо хоног бүр");},
  get race(){return uiText("Уралдаан");},
  get social(){return uiText("Уулзалт");},
};
const GUEST_PREVIEW_COUNT = 7;

/** «1-д», «3-т» — the place in a line. */
function nth(n: number): string {
  if(getLanguage()==="en")return `#${n}`;
  const tens = n % 100, last = n % 10;
  const t = last === 0 ? tens === 10 : [2, 3, 4].includes(last);
  return `${n}-${t ? uiText("т") : uiText("д")}`;
}
const km = (n: number): string => uiText("{0} км", Number.isInteger(n) ? n : n.toFixed(1));

/** The title with its last long word in the serif accent. */
function Title({text}: {text: string}) {
  useSiteLanguage();
  const words = text.split(" ");
  let at = -1;
  words.forEach((w, i) => { if (/^\p{L}{4,}$/u.test(w)) at = i; });
  if (at < 0) return <>{text}</>;
  return <>{words.slice(0, at).join(" ")}{at > 0 ? " " : ""}<i className="serif">{words[at]}</i>{at < words.length - 1 ? " " : ""}{words.slice(at + 1).join(" ")}</>;
}

// ── calendar file, built in the browser ─────────────────────────────
function icsStamp(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}
function downloadIcs(e: EventItem): void {
  const blob=new Blob([buildCombinedIcs([],[e],getLanguage())],{type:"text/calendar;charset=utf-8"});
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `7k-${e.id}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function share(e: EventItem): Promise<void> {
  const url  = `${window.location.origin}/events/${e.id}`;
  const text = `${e.title} · ${fullDay(e.startsAt)}, ${time(e.startsAt)} · ${e.place}`;
  if (navigator.share) {
    try {
      await navigator.share({title: `7K · ${e.title}`, text, url});
      return;
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast(uiText("Урилгын холбоосыг хууллаа"));
  } catch {
    toast(uiText("Холбоосыг хуулж чадсангүй. Хаягийн мөрөөс хуулна уу."), "error");
  }
}

// ── the page ─────────────────────────────────────────────────────────
function InvitePage() {
  useSiteLanguage();
  const {eventId} = Route.useParams();
  const {before}=Route.useSearch();
  const id = Number(eventId);
  const ok = Number.isInteger(id) && id > 0;
  const q = useQuery({
    queryKey: ["event", id,before],
    queryFn : () => getEvent({data: {id,before}}),
    enabled : ok,
    retry   : false,
    refetchInterval: 30000,
  });

  if (ok && q.isPending) {
    return (
      <main className="page">
        <div className="wrap ev-invite">
          <div className="ev-ghost ev-ghost--poster"><p className="skeleton">{uiText("Ачааллаж байна…")}</p></div>
          <div className="ev-side" aria-busy="true" />
        </div>
      </main>
    );
  }
  if (!ok || q.isError || !q.data) {
    return (
      <main className="page">
        <div className="wrap page-head">
          <p className="label">{uiText("Эвент")}</p>
          <h1>{uiText("Урилга ")}<i className="serif">{uiText("олдсонгүй")}</i></h1>
          <p className="lead">{uiText("Энэ эвент цуцлагдсан эсвэл холбоос буруу байж магадгүй.")}</p>
          <p className="ev-notfound"><Link className="btn btn-quiet" to="/events">{uiText("Бүх эвентийг харах")}</Link></p>
        </div>
      </main>
    );
  }
  return <Invite ev={q.data} />;
}

function Invite({ev}: {ev: EventDetail}) {
  useSiteLanguage();
  const {before}=Route.useSearch();
  const o=experienceOf(ev.experience);
  const [formOpen,setFormOpen]=useState(false);
  const {user}  = useAuth();
  const gate    = useLoginGate();
  const cache   = useQueryClient();
  const id      = ev.id;
  const my      = ev.my;
  const status  = my?.status ?? null;
  const now = useEventClock();
  const phase = eventPhase(ev.startsAt, ev.rsvpClosesAt, now);
  const past = phase === "past";
  const staff = user?.role === "admin" || user?.role === "organizer";
  const mainRef = useRef<HTMLButtonElement>(null);
  const [asking, setAsking] = useState<null | {to: Answer | "cancel"}>(null);

  const refresh = () => Promise.all([
    cache.invalidateQueries({queryKey: ["events"]}),
    cache.invalidateQueries({queryKey: ["event", id]}),
    cache.invalidateQueries({queryKey: ["profile"]}),
  ]);
  const merge = (item: EventItem) =>
    cache.setQueriesData<EventDetail>({queryKey:["event",id]}, (old) => (old ? {...old, ...item} : old));

  const answer = useMutation({
    mutationFn: (to: Answer) => rsvp({data: {eventId: id, status: to}}),
    onSuccess : (item) => {
      merge(item);
      const s = item.my?.status;
      if (s === "going") {
        burst(mainRef.current);
        toast(uiText("Бүртгүүллээ. Эвентээр уулзъя!"));
      } else if (s === "waitlist") {
        toast(item.my?.waitlistPosition
          ? uiText("Хүлээлгийн жагсаалтын {0} орлоо", nth(item.my.waitlistPosition))
          : uiText("Хүлээлгийн жагсаалтад орлоо"));
      } else if (s === "maybe") {
        toast(uiText("Магадгүй гэж хариуллаа"));
      } else if (s === "declined") {
        toast(uiText("Ойлголоо. Дараагийн эвентээр уулзъя"));
      }
      void refresh();
    },
    onError: toastError,
  });

  const cancel = useMutation({
    mutationFn: () => cancelRsvp({data: {eventId: id}}),
    onSuccess : (item) => { merge(item); toast(uiText("Бүртгэлийг цуцаллаа")); void refresh(); },
    onError   : toastError,
  });

  const busy = answer.isPending || cancel.isPending;

  const choose = (to: Answer) => {
    if (ev.isDraft || ev.cancelledAt || phase !== "open" || !gate()) return;
    if(to==="going"){setFormOpen(true);return;}
    if (to === status) return;
    if ((status === "going" || status === "waitlist") ) {
      setAsking({to});
      return;
    }
    answer.mutate(to);
  };

  const full = ev.seatsLeft === 0;
  const mainBig =
    status === "going" ? uiText("Та бүртгүүлсэн")
    : status === "pending" ? uiText("Зөвшөөрөл хүлээж байна")
    : status === "waitlist" ? (my?.waitlistPosition ? uiText("Жагсаалтын {0}", nth(my.waitlistPosition)) : uiText("Жагсаалтад"))
    : full ? o.waitlist?uiText("Хүлээлгийн жагсаалтад орох"):uiText("Суудал дүүрсэн.") : uiText("Эвентэд бүртгүүлэх");
  const mainSmall = status === "waitlist" ? uiText("Хүлээлгийн жагсаалт") : uiText("Ирнэ");

  return (
    <main className="page ev-experience">
      <div className="wrap">
        <div className="ev-detail-nav"><Link className="label ev-back" to="/events" search={{view: past ? "past" : "upcoming"}}>{uiText("← Эвентүүд")}</Link>
          {o.visibility!=="unlisted"&&<Link className="ev-glass-button" to="/calendar" search={{year: parts(ev.startsAt).y, show: "7k"}} hash={`event-${ev.id}`}>{uiText("Календарьт харах ↗")}</Link>}</div>
        {staff && <div className="ev-host-tools"><span className="label">{uiText("Зохион байгуулагч · 7K")}</span><Link className="ev-glass-button" to="/admin" search={{tab: "events", edit: String(id)}}>{uiText("Урилга засах")}</Link><Link className="ev-glass-button" to="/admin" search={{tab: "roster", event: id}}>{uiText("Бүртгэл ба ирц")}</Link></div>}
      </div>
      <div className="wrap ev-invite">
        <Poster ev={ev} />

        <div className="ev-side">
          {ev.isDraft&&<section className="ev-block" role="status"><h2>{uiText("Ноорог")}</h2><p>{uiText("Урилга зөвхөн зохион байгуулагчид харагдана. Удирдлагаас нийтэлсний дараа бүртгэл нээгдэнэ.")}</p></section>}
          {ev.cancelledAt?<section className="ev-block" role="status"><p className="label">{uiText("Цуцлагдсан")}</p><h2>{uiText("Энэ эвент цуцлагдсан")}</h2><p className="muted">{uiText("Урилга болон дурсамж архивт хадгалагдана.")}</p></section>:past ? (
            <section className="ev-block ev-past">
              <p className="label">{uiText("Өнгөрсөн")}</p>
              <h2>{uiText("Энэ эвент болж ")}<i className="serif">{uiText("өнгөрсөн")}</i></h2>
              <p className="muted">{fullDay(ev.startsAt)}, {time(ev.startsAt)}{uiText(". Энэ эвентийн бүртгэл хаагдсан.")}</p><Link className="ev-glass-button" to="/events" search={{view: "upcoming"}}>{uiText("Дараагийн эвентүүд →")}</Link>
              {my?.checkedIn && <Stamp eventId={id} who={user?.clubId ?? ""} />}
            </section>
          ) : (
            <>
              {phase === "open" ? <section className="ev-block" aria-labelledby="ev-rsvp-h">
                <p className="label">{uiText("Хариу")}</p>
                <p className="ev-deadline"><span className="ev-live-dot" aria-hidden="true" />RSVP · {fullDay(ev.rsvpClosesAt)}, {time(ev.rsvpClosesAt)} {uiText(" хүртэл")}</p>
                <h2 id="ev-rsvp-h">{uiText("Та ")}<i className="serif">{uiText("ирэх")}</i> {uiText(" үү?")}</h2>
                <div className="ev-choices" role="group" aria-label={uiText("Ирэх эсэх")}>
                  <button ref={mainRef} type="button" className="ev-choice ev-choice--main"
                    aria-pressed={status === "going" || status === "waitlist"}
                    disabled={busy||ev.isDraft||full&&!o.waitlist&&status!=="going"} onClick={() => choose("going")}>
                    <span className="ev-choice-icon" aria-hidden="true"><ClubGlyph name="runner"/></span>
                    <span className="ev-choice-small">{mainSmall}</span>
                    <span className="ev-choice-word">{mainBig}</span>
                  </button>
                  <button type="button" className="ev-choice" hidden={!o.allowMaybe} aria-pressed={status === "maybe"}
                    disabled={busy||ev.isDraft} onClick={() => choose("maybe")}>
                    <span className="ev-choice-icon" aria-hidden="true"><ClubGlyph name="question"/></span>
                    <span className="ev-choice-word">{uiText("Магадгүй")}</span>
                  </button>
                  <button type="button" className="ev-choice" aria-pressed={status === "declined"}
                    disabled={busy||ev.isDraft} onClick={() => choose("declined")}>
                    <span className="ev-choice-icon" aria-hidden="true"><ClubGlyph name="decline"/></span>
                    <span className="ev-choice-word">{uiText("Чадахгүй")}</span>
                  </button>
                </div>
                {!user && <p className="muted ev-note">{uiText("Хариулахын тулд нэвтэрнэ. 7K ID тань ирцийг тань бүртгэнэ.")}</p>}
                {ev.feeMnt > 0 && (
                  <p className="ev-note">{uiText("Хураамж ")}<b className="price">{mnt(ev.feeMnt)}</b> {uiText(" — эвентийн өдөр газар дээр нь бэлнээр эсвэл картаар төлнө. Онлайнаар төлөх шаардлагагүй.")}</p>
                )}
              </section> : <section className="ev-block ev-closed" role="status"><p className="label">{uiText("RSVP хаагдсан")}</p><h2>{uiText("Бүртгэлийн хугацаа ")}<i className="serif">{uiText("дууссан.")}</i></h2><p className="muted">{fullDay(ev.rsvpClosesAt)}, {time(ev.rsvpClosesAt)}{uiText("-д бүртгэл хаагдсан. Эвент ")}{fullDay(ev.startsAt)}, {time(ev.startsAt)}{uiText("-д болно.")}</p></section>}

              {status === "going" && user && (
                <Ticket ev={ev} name={user.name} clubId={user.clubId} busy={busy}
                  onCancel={() => setAsking({to: "cancel"})} />
              )}

              {status === "waitlist" && (
                <section className="ev-block ev-wait">
                  <p className="ev-wait-no">{my?.waitlistPosition ?? "—"}</p>
                  <div>
                    <p className="ev-wait-title">
                      {my?.waitlistPosition ? uiText("Хүлээлгийн жагсаалтын {0}", nth(my.waitlistPosition)) : uiText("Хүлээлгийн жагсаалтад")}
                    </p>
                    <p className="muted">{uiText("Суудал дүүрсэн. Бүртгэл нээлттэй хугацаанд суудал гарвал дарааллын эхний хүн автоматаар «Ирнэ» болно.")}</p>
                    <button type="button" className="btn btn-quiet btn-small ev-wait-cancel" disabled={busy}
                      onClick={() => setAsking({to: "cancel"})}>{uiText("Бүртгэл цуцлах")}</button>
                  </div>
                </section>
              )}


              {my?.checkedIn && status !== "going" && <Stamp eventId={id} who={user?.clubId ?? ""} solo />}
            </>
          )}

          {!past&&!ev.cancelledAt&&ev.kind!=="social"&&<p className="ev-note"><Link className="link" to="/first-run">{uiText("Анх удаа гүйх гэж байна уу?")} →</Link></p>}
          {status==="pending"&&!ev.cancelledAt&&<section className="ev-block" role="status"><h2>{uiText("Зөвшөөрөл хүлээж байна")}</h2><p className="muted">{uiText("Зохион байгуулагч хүсэлтийг хянана.")}</p>{!past&&<button className="btn btn-quiet" disabled={busy} onClick={()=>setAsking({to:"cancel"})}>{uiText("Бүртгэл цуцлах")}</button>}</section>}
          {my?.status&&<section className="ev-block"><p>{my.details?.distance} {my.details?.pace} {my.details?.plusOnes?uiText("Нэмэлт хүн: {0}",my.details.plusOnes):""}</p><EventNotificationPreference event={ev}/><Link className="link" to="/events">{uiText("Эвентийн мэдэгдэл")}</Link></section>}
          {ev.checkinOpen && status==="going" && !my?.checkedIn && <CheckIn ev={ev} />}
          <Guests ev={ev} past={past} />
          <div className="ev-actions">
            <button type="button" className="btn btn-quiet" onClick={() => void share(ev)}>{uiText("Урилга хуваалцах")}</button>
            {<button type="button" className="btn btn-quiet" onClick={() => downloadIcs(ev)}>{uiText("Календарь татах (.ics)")}</button>}{ev.endsAt&&!ev.cancelledAt&&<><a className="btn btn-quiet" target="_blank" rel="noopener" href={"https://calendar.google.com/calendar/render?"+new URLSearchParams({action:"TEMPLATE",text:ev.title,dates:`${icsStamp(new Date(ev.startsAt))}/${icsStamp(new Date(ev.endsAt))}`,location:ev.place,details:`${ev.description}\n${window.location.href}`})}>Google Calendar ↗</a><a className="btn btn-quiet" target="_blank" rel="noopener" href={"https://outlook.live.com/calendar/0/deeplink/compose?"+new URLSearchParams({subject:ev.title,startdt:ev.startsAt,enddt:ev.endsAt,location:ev.place,body:window.location.href})}>Outlook ↗</a></>}
          </div>

          {o.photos!=="hidden"&&<EventAlbumLink eventId={ev.id} past={past||o.photosBefore}/>}<Reactions ev={ev} />
          <EventDiscussion event={ev} before={before}/>
        </div>
      </div>

      {formOpen&&<EventRsvpForm event={ev} onClose={()=>setFormOpen(false)} onSaved={item=>{merge(item);setFormOpen(false);toast(item.my?.status==="pending"?uiText("Зөвшөөрөл хүлээж байна"):item.my?.status==="waitlist"?uiText("Хүлээлгийн жагсаалтад орлоо"):uiText("Бүртгүүллээ. Эвентээр уулзъя!"));void refresh();}}/>}
      {asking && (
        <Confirm
          title={asking.to === "cancel" ? uiText("Бүртгэлээ цуцлах уу?") : uiText("Суудлаасаа татгалзах уу?")}
          body={status === "waitlist"
            ? uiText("Хүлээлгийн жагсаалт дахь байраа алдана. Дахин бүртгүүлбэл жагсаалтын төгсгөлд орно.")
            : phase === "open" ? uiText("Таны суудал хүлээлгийн жагсаалтын эхний хүнд шилжинэ.") : uiText("Бүртгэл хаагдсан тул хүлээлгийн жагсаалтаас шинэ хүн шилжихгүй.")}
          yes={asking.to === "cancel" ? uiText("Бүртгэл цуцлах") : asking.to === "maybe" ? uiText("Магадгүй гэж хариулах") : uiText("Чадахгүй гэж хариулах")}
          no={uiText("Үлдэх")}
          onNo={() => setAsking(null)}
          onYes={() => {
            const to = asking.to;
            setAsking(null);
            if (to === "cancel") cancel.mutate();
            else answer.mutate(to);
          }}
        />
      )}
    </main>
  );
}

// ── the poster ───────────────────────────────────────────────────────
function Poster({ev}: {ev: EventDetail}) {
  useSiteLanguage();
  const phase = eventPhase(ev.startsAt, ev.rsvpClosesAt, useEventClock());
  const seats = ev.cancelledAt?uiText("Цуцлагдсан"):phase !== "open" ? uiText("RSVP хаагдсан") :
    ev.seatsLeft == null ? uiText("Суудал хязгааргүй")
    : ev.seatsLeft === 0 ? experienceOf(ev.experience).waitlist?uiText("Дүүрсэн — хүлээлгийн жагсаалт нээлттэй"):uiText("Суудал дүүрсэн.")
    : uiText("{0} суудал үлдсэн", ev.seatsLeft);
  return (
    <article className="ev-poster" data-theme={ev.theme}>
      <span className="ev-sticker" aria-hidden="true"><ClubGlyph name={ev.sticker}/></span>
      {ev.coverUrl && <img className="ev-poster-cover" src={ev.coverUrl} alt="" />}
      <p className="label">7K · {KIND_LABEL[ev.kind]}</p>
      <h1 className="ev-poster-title"><Title text={ev.title} /></h1>
      <time className="ev-poster-time" dateTime={ev.startsAt}>{time(ev.startsAt)}</time>
      <p className="ev-poster-day">{parts(ev.startsAt).y} · {fullDay(ev.startsAt)}</p>
      <dl className="ev-facts">
        <div className="ev-facts-wide">
          <dt className="label">{uiText("Хаана")}</dt>
          <dd><a className="link" href={mapLink(ev.mapQuery || ev.place)} target="_blank" rel="noopener">{ev.place}</a></dd>
        </div>
        <div><dt className="label">{uiText("Зай")}</dt><dd>{km(ev.distanceKm)}</dd></div>
        <div><dt className="label">{uiText("Хураамж")}</dt><dd>{ev.feeMnt > 0 ? <span className="price">{mnt(ev.feeMnt)}</span> : uiText("үнэгүй")}</dd></div>
        <div className="ev-facts-wide" hidden={ev.countsVisible===false}>
          <dt className="label">{uiText("Суудал")}</dt>
          <dd>{seats}</dd>
        </div>
      </dl>
      {ev.endsAt&&<p className="muted">{uiText("Дуусах цаг")}: {fullDay(ev.endsAt)} · {time(ev.endsAt)}</p>}<p className="muted">{uiText("Улаанбаатарын цаг · UTC+8")}</p>
      {ev.description && <p className="ev-poster-text">{ev.description}</p>}
      {ev.experience?.routeUrl&&<p><a className="btn btn-quiet" href={ev.experience.routeUrl} target="_blank" rel="noopener">{uiText("Маршрут нээх")} ↗</a></p>}
      {(["host","agenda","instructions","faq","sponsors","recap"] as const).map(key=>ev.experience?.[key]?<section className="event-info-section" key={key}><h2>{{host:uiText("Зохион байгуулагч"),agenda:uiText("Хөтөлбөр"),instructions:uiText("Бэлтгэл ба аюулгүй байдлын заавар"),faq:uiText("Түгээмэл асуулт"),sponsors:uiText("Түнш, ивээн тэтгэгч"),recap:uiText("Эвентийн тэмдэглэл")}[key]}</h2><p>{ev.experience[key]}</p></section>:null)}
    </article>
  );
}

// ── the ticket (going) ───────────────────────────────────────────────
function Ticket({ev, name, clubId, busy, onCancel}: {
  ev: EventDetail; name: string; clubId: string; busy: boolean; onCancel: () => void;
}) {
  useSiteLanguage();

  return (
    <section className="ev-ticket" aria-label={uiText("Таны тасалбар")}>
      <div className="ev-ticket-main">
        <p className="label">{uiText("7K · Тасалбар")}</p>
        <p className="ev-ticket-title">{ev.title}</p>
        <p className="ev-ticket-when">{fullDay(ev.startsAt)} · {time(ev.startsAt)}</p>
        <p className="ev-ticket-meet">{ev.place} · {uiText("7K ID-гаа барианы ширээнд хэлээрэй.")}</p>
        <button type="button" className="btn btn-quiet btn-small" disabled={busy} onClick={onCancel}>{uiText("Бүртгэл цуцлах")}</button>
      </div>
      <div className="ev-ticket-perf" aria-hidden="true" />
      <div className="ev-ticket-stub">
        <p className="label">{uiText("Гүйгч")}</p>
        <p className="ev-ticket-id">{clubId}</p>
        <p className="ev-ticket-name">{name}</p>
        {ev.my?.checkedIn && <Stamp eventId={ev.id} who={clubId} />}
      </div>
    </section>
  );
}

// ── the checked-in stamp: confetti the first time it is seen ────────
function Stamp({eventId, who, solo = false}: {eventId: number; who: string; solo?: boolean}) {
  useSiteLanguage();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const key = `7k-stamp-${eventId}-${who}`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "1");
    } catch { /* private mode: celebrate anyway */ }
    burst(ref.current);
  }, [eventId, who]);
  return (
    <div ref={ref} className={`ev-stamp${solo ? " ev-stamp--solo" : ""}`} role="status">
      <span>{uiText("Ирц")}</span>
      <b>{uiText("бүртгэгдлээ")}</b>
    </div>
  );
}

// ── on-site check-in ─────────────────────────────────────────────────
function CheckIn({ev}: {ev: EventDetail}) {
  useSiteLanguage();
  const gate  = useLoginGate();
  const cache = useQueryClient();
  const [digits, setDigits] = useState(["", "", "", ""]);
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const code  = digits.join("");

  const send = useMutation({
    mutationFn: () => checkIn({data: {eventId: ev.id, code}}),
    onSuccess : (item) => {
      cache.setQueriesData<EventDetail>({queryKey:["event", ev.id]}, (old) => (old ? {...old, ...item} : old));
      toast(uiText("Ирц бүртгэгдлээ. Сайн гүйлээ!"));
      void Promise.all([
        cache.invalidateQueries({queryKey: ["events"]}),
        cache.invalidateQueries({queryKey: ["event", ev.id]}),
        cache.invalidateQueries({queryKey: ["profile"]}),
      ]);
    },
    onError: (e) => {
      toastError(e);
      setDigits(["", "", "", ""]);
      boxes.current[0]?.focus();
    },
  });

  const put = (from: number, text: string) => {
    const got = text.replace(/\D/g, "").slice(0, 4 - from).split("");
    if (!got.length) return;
    const next = [...digits];
    got.forEach((d, k) => { next[from + k] = d; });
    setDigits(next);
    const to = Math.min(from + got.length, 3);
    boxes.current[to]?.focus();
    boxes.current[to]?.select();
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!gate()) return;
    if (code.length < 4) {
      toast(uiText("Дөрвөн оронтой кодоо бүтэн оруулна уу"), "error");
      return;
    }
    send.mutate();
  };

  return (
    <section className="ev-block ev-checkin" aria-labelledby="ev-checkin-h">
      <p className="label">{uiText("Газар дээр нь")}</p>
      <h2 id="ev-checkin-h">{uiText("Ирцээ ")}<i className="serif">{uiText("бүртгүүлэх")}</i></h2>
      <p className="muted">{uiText("Зохион байгуулагч 4 оронтой код хэлнэ. Кодоо оруулаад ирцээ бүртгүүлээрэй — оролцсон эвент тань профайлд үлдэнэ.")}</p>
      <form className="ev-code-form" onSubmit={submit}>
        <div className="ev-code" role="group" aria-label={uiText("Ирцийн код")}>
          {digits.map((d, i) => (
            <input key={i} ref={(el) => { boxes.current[i] = el; }}
              className="ev-code-box" value={d} inputMode="numeric" pattern="[0-9]*"
              autoComplete={i === 0 ? "one-time-code" : "off"} aria-label={uiText("{0}-р орон", i + 1)}
              disabled={send.isPending}
              onFocus={(e) => e.currentTarget.select()}
              onPaste={(e) => { e.preventDefault(); put(i, e.clipboardData.getData("text")); }}
              onChange={(e) => {
                const raw = e.currentTarget.value.replace(/\D/g, "");
                if (!raw) {
                  const next = [...digits]; next[i] = ""; setDigits(next);
                  return;
                }
                put(i, raw.length > 1 && d && raw.startsWith(d) && raw.length === 2 ? raw.slice(1) : raw);
              }}
              onKeyDown={(e) => {
                if (e.key === "Backspace" && !digits[i] && i > 0) {
                  e.preventDefault();
                  const next = [...digits]; next[i - 1] = ""; setDigits(next);
                  boxes.current[i - 1]?.focus();
                } else if (e.key === "ArrowLeft" && i > 0) {
                  e.preventDefault(); boxes.current[i - 1]?.focus();
                } else if (e.key === "ArrowRight" && i < 3) {
                  e.preventDefault(); boxes.current[i + 1]?.focus();
                }
              }} />
          ))}
        </div>
        <button type="submit" className="btn ev-code-go" disabled={send.isPending || code.length < 4}>{uiText("Ирц бүртгүүлэх")}</button>
      </form>
    </section>
  );
}

// ── who is coming ────────────────────────────────────────────────────
function Guests({ev, past}: {ev: EventDetail; past: boolean}) {
  useSiteLanguage();
  const {guests: all} = Route.useSearch();
  const navigate = Route.useNavigate();
  const groups: {title: string; rows: EventGuest[]}[] = [
    {title: past ? uiText("Ирнэ гэж бүртгүүлсэн") : uiText("Ирнэ"), rows: ev.guests.filter(g => g.status === "going")},
    {title: uiText("Магадгүй"), rows: ev.guests.filter(g => g.status === "maybe")},
    {title: uiText("Хүлээлгийн жагсаалт"), rows: ev.guests.filter(g => g.status === "waitlist")},
  ].filter(g => g.rows.length > 0);
  const preview = ev.guests.filter(g => g.status === "going").slice(0, GUEST_PREVIEW_COUNT);
  const remaining = ev.guests.length - preview.length;
  const close = () => void navigate({search: previous => ({...previous, guests: undefined}), replace: true, resetScroll: false});

  if (ev.guestListVisible === false) return <section className="ev-block"><p className="muted">{uiText("Оролцогчдын жагсаалт хязгаарлагдсан.")}</p></section>;
  return (
    <section className="ev-block" id="ev-guests" aria-labelledby="ev-guests-h">
      <div className="ev-block-head">
        <h2 id="ev-guests-h">{past ? uiText("Бүртгүүлсэн хүмүүс") : uiText("Хэн ирэх вэ?")}</h2>

      </div>
      {ev.guests.length === 0 ? (
        <p className="empty">{uiText("Бүртгүүлсэн хүн одоогоор алга.")}</p>
      ) : (
        <div className="ev-guest-stack">
          {preview.map(guest => (
            <MemberLink key={guest.clubId} clubId={guest.clubId} ariaLabel={uiText("{0} · Профайл үзэх", guest.name)}>
              <Avatar name={guest.name} src={guest.avatarUrl}/>
            </MemberLink>
          ))}
          <button type="button" className="ev-guest-stack-more"
            onClick={() => void navigate({search: previous => ({...previous, guests: "all"}), resetScroll: false})}
            aria-label={uiText("Оролцогчдын жагсаалт")} aria-haspopup="dialog" aria-expanded={!!all}>
            +{ev.countsVisible !== false && remaining > 0 ? remaining : ""}
          </button>
        </div>
      )}
      {all && ev.guests.length > 0 && (
        <RaceDialog label={uiText("Оролцогчдын жагсаалт")} onClose={close}>
          {groups.map(group => (
            <div key={group.title} className="ev-group">
              <p className="label">{group.title}{ev.countsVisible !== false ? ` · ${group.rows.length}` : ""}</p>
              <ul className="ev-guests">
                {group.rows.map(guest => (
                  <li key={guest.clubId} className="ev-guest">
                    <MemberLink clubId={guest.clubId} ariaLabel={uiText("{0} · Профайл үзэх", guest.name)}>
                      <MemberAvatar name={guest.name} src={guest.avatarUrl}/>
                    </MemberLink>
                    <span className="ev-guest-who">
                      <MemberLink className="ev-guest-name member-link" clubId={guest.clubId}>{guest.name}</MemberLink>
                      <span className="ev-guest-id">{guest.clubId}{guest.checkedIn && uiText(" · ирсэн")} {guest.distance} {guest.pace} {guest.plusOnes ? `+${guest.plusOnes}` : ""}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </RaceDialog>
      )}
    </section>
  );
}

// ── reactions ────────────────────────────────────────────────────────
function Reactions({ev}: {ev: EventDetail}) {
  useSiteLanguage();
  const gate  = useLoginGate();
  const cache = useQueryClient();
  const react = useMutation({
    mutationFn: (emoji: string) =>
      toggleReaction({data: {eventId: ev.id, emoji: emoji as Emoji}}),
    onSuccess : (reactions) => {
      cache.setQueriesData<EventDetail>({queryKey:["event", ev.id]}, (old) => (old ? {...old, reactions} : old));
      void cache.invalidateQueries({queryKey: ["event", ev.id]});
    },
    onError: toastError,
  });
  return (
    <section className="ev-block ev-block--tight" aria-label={uiText("Сэтгэгдэл")}>
      <div className="ev-reactions">
        {ev.reactions.map((r) => (
          <button key={r.emoji} type="button" className="ev-reaction" aria-pressed={r.mine}
            aria-label={`${uiText(glyphLabel(r.emoji))} · ${r.count}`} disabled={react.isPending}
            onClick={() => { if (gate()) react.mutate(r.emoji); }}>
            <span className="ev-reaction-icon" aria-hidden="true"><ClubGlyph name={r.emoji}/></span>
            <span className="num">{r.count}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
