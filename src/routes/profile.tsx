import {useLanguage as useSiteLanguage, translate as uiText} from "../lib/i18n";
import {z} from "zod";
import {useEffect, useState, type FormEvent} from "react";
import {createFileRoute, Link} from "@tanstack/react-router";
import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import {myProfile, sampleProfile, updateName} from "../server/profile";
import {myOrders} from "../server/shop";
import {cancelRsvp} from "../server/events";
import type {Achievement, EventItem, OrderStatus, Profile, Role, WeekDot} from "../server/types";
import {Confirm, DemoChip, toast, toastError} from "../components/ui";
import {useAuth} from "../lib/auth";
import {SHOP_URL} from "../lib/links";
import {StravaConnection} from "../components/StravaConnection";
import {dayMonth, fullDay, mnt, parts, shortDay, time} from "../lib/format";

export const Route = createFileRoute("/profile")({
  validateSearch : z.object({
    history : z.enum(["all"]).optional().catch(undefined),
  }),
  component      : ProfilePage,
});

const ROLE: Record<Role, string> = {get user(){return uiText("Гүйгч");}, get organizer(){return uiText("Зохион байгуулагч");}, get admin(){return uiText("Админ");}};
const ORDER: Record<OrderStatus, string> = {
  get new(){return uiText("Шинэ");}, get confirmed(){return uiText("Баталгаажсан");}, get ready(){return uiText("Авахад бэлэн");}, get picked_up(){return uiText("Авсан");}, get cancelled(){return uiText("Цуцлагдсан");},
};
const STAMP: Record<string, string> = {
  "first-7k": "👟", ten: "🔟", "twenty-five": "⭐", "streak-4": "📅", winter: "🥶", race: "🏅",
};
const HISTORY_SHORT = 10;

const km = (n: number) => n.toLocaleString("en-US", {maximumFractionDigits: 1});
const thisYear = () => parts(new Date()).y;
const dateOf = (iso: string) => {
  const p = parts(iso);
  return p.y === thisYear() ? dayMonth(iso) : uiText("{0} оны {1}", p.y, dayMonth(iso));
};

function ProfilePage() {
  const {lang}=useSiteLanguage();
  const {user, loading} = useAuth();
  const mine   = useQuery({queryKey: ["profile"], queryFn: () => myProfile(), enabled: !!user});
  const sample = useQuery({queryKey: ["sample-profile"], queryFn: () => sampleProfile(), enabled: !loading && !user});
  const q      = user ? mine : sample;

  useEffect(() => { if (q.error) toastError(q.error); }, [q.error]);

  return (
    <main className="page pro-page">
      {!loading && !user && (
        <section className="wrap page-head pro-invite">
          <p className="label">{uiText("Профайл")}</p>
          <h1>{lang==="en"?<>Every runner has a <i className="serif">7K ID</i></>:<>{uiText("Гүйгч бүр ")}<i className="serif">7K ID</i>{uiText("-тай")}</>}</h1>
          <p className="lead">{uiText("Барианы ширээн дээр ирцээ бүртгүүлэх бүрд нэг цэг нэмэгдэнэ. Доор жишээ гүйгчийн профайл байна.")}</p>
          <Link to="/login" search={{next: "/profile"}} className="btn pro-invite-btn">{uiText("7K ID авах")}</Link>
        </section>
      )}
      {loading || q.isPending ? (
        <div className="wrap"><p className="skeleton">{uiText("Ачааллаж байна…")}</p></div>
      ) : q.error || !q.data ? (
        <div className="wrap empty">
          <p>{uiText("Профайл ачаалж чадсангүй.")}</p>
          <button type="button" className="btn btn-quiet btn-small pro-retry" onClick={() => void q.refetch()}>{uiText("Дахин ачаалах")}</button>
        </div>
      ) : (
        <ProfileView profile={q.data} own={!!user} />
      )}
    </main>
  );
}

function ProfileView({profile: p, own}: {profile: Profile; own: boolean}) {
  useSiteLanguage();
  const {logout} = useAuth();
  return (
    <div className={own ? "pro-own" : "pro-sample"}>
      <Hero profile={p} own={own} />
      <Weeks profile={p} />
      <div className="wrap pro-body">
        <Stamps list={p.achievements} demo={p.isDemo} />
        <Upcoming list={p.upcoming} own={own} />
        <History profile={p} />
        {own && <Orders />}
        <StravaConnection own={own} />
        {own && (
          <div className="pro-out">
            <button type="button" className="btn btn-quiet"
              onClick={() => logout().catch(toastError)}>{uiText("Гарах")}</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ── 1 + 2: the ID and three figures ──────────────────────────────────
function Hero({profile: p, own}: {profile: Profile; own: boolean}) {
  useSiteLanguage();
  const cache = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [name, setName]       = useState(p.name);

  const save = useMutation({
    mutationFn: (n: string) => updateName({data: {name: n}}),
    onSuccess: async () => {
      setEditing(false);
      await Promise.all([
        cache.invalidateQueries({queryKey: ["me"]}),
        cache.invalidateQueries({queryKey: ["profile"]}),
      ]);
      toast(uiText("Нэр хадгалагдлаа"));
    },
    onError: toastError,
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    save.mutate(n);
  };

  const s = p.stats;
  return (
    <section className="wrap pro-hero" aria-label="7K ID">
      <p className="label pro-idlabel">7K ID {p.isDemo && <DemoChip />}</p>
      <p className="pro-id">{p.clubId}</p>

      {editing ? (
        <form className="pro-name-form" onSubmit={submit}>
          <input className="input" value={name} maxLength={80} autoFocus aria-label={uiText("Нэр")}
            onChange={(e) => setName(e.target.value)} />
          <button type="submit" className="btn btn-ink" disabled={save.isPending || !name.trim()}>
            {save.isPending ? uiText("Хадгалж байна…") : uiText("Хадгалах")}
          </button>
          <button type="button" className="btn btn-quiet" onClick={() => { setEditing(false); setName(p.name); }}>{uiText("Болих")}</button>
        </form>
      ) : (
        <div className="pro-name">
          {own ? <h1>{p.name}</h1> : <h2>{p.name}</h2>}
          {own && <button type="button" className="link pro-edit" onClick={() => { setName(p.name); setEditing(true); }}>{uiText("Нэр засах")}</button>}
        </div>
      )}
      <p className="muted pro-meta">{ROLE[p.role]} · {parts(p.joinedAt).y} {uiText(" оноос хойш")}</p>

      <dl className="pro-figures">
        <div><dt>{uiText("ирц")}</dt><dd className="figure">{s.attendanceCount}</dd></div>
        <div><dt>{uiText("км")}</dt><dd className="figure">{km(s.totalKm)}</dd></div>
        <div>
          <dt>{uiText("тасралтгүй долоо хоног")}</dt>
          <dd className="figure">{s.streakWeeks}</dd>
          <dd className="muted pro-best">{uiText("хамгийн урт нь ")}{s.bestStreakWeeks}</dd>
        </div>
      </dl>
    </section>
  );
}

// ── 3: the strip of Saturdays ────────────────────────────────────────
function Weeks({profile: p}: {profile: Profile}) {
  useSiteLanguage();
  const weeks = p.weeks;
  const s = p.stats;
  const sentence = s.streakWeeks > 0
    ? uiText("{0} долоо хоног тасралтгүй ирж байна. Энэ бямба 09:00-д уулзъя.", s.streakWeeks)
    : s.attendanceCount > 0
      ? uiText("Энэ бямба гарагт ирээд шинэ цуваагаа эхлүүлээрэй.")
      : uiText("Бямба гарагийн гүйлтэд ирж, барианы ширээн дээр ирцээ бүртгүүлэхэд эхний цэг тань энд тодорно.");
  const word = (w: WeekDot) =>
    w.state === "came" ? uiText("ирсэн") : w.state === "missed" ? uiText("ирээгүй") : uiText("энэ бямба");
  return (
    <section className="band band--frost pro-weeks" aria-label={uiText("Сүүлийн 12 бямба гарагийн ирц")}>
      <div className="wrap">
        <p className="label">{uiText("Сүүлийн 12 бямба ")}{p.isDemo && <DemoChip />}</p>
        <p className="pro-sentence">{sentence}</p>
        {weeks.length > 0 && (
          <ol className="pro-dots">
            {weeks.map((w, i) => {
              const first = i === 0;
              const last  = i === weeks.length - 1;
              const show  = first || last || w.state === "missed";
              const cls   = [w.state === "missed" && "miss", w.state === "next" && "next", !first && !last && "mid"]
                .filter(Boolean).join(" ");
              return (
                <li key={w.date} className={cls || undefined}>
                  <span className="pro-sr">{dayMonth(w.date)} — {word(w)}</span>
                  {show && <em aria-hidden="true">{w.state === "next" ? uiText("энэ бямба") : shortDay(w.date)}</em>}
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
}

// ── 4: achievements as stamps ────────────────────────────────────────
function Stamps({list, demo}: {list: Achievement[]; demo: boolean}) {
  useSiteLanguage();
  const earned = list.filter((a) => a.earnedAt).length;
  return (
    <section className="pro-sec" aria-label={uiText("Амжилт")}>
      <div className="pro-sec-head">
        <h2>{uiText("Амжилт")}</h2>
        <p className="label">{earned} / {list.length} {demo && <DemoChip />}</p>
      </div>
      {list.length === 0 ? (
        <p className="empty">{uiText("Амжилт удахгүй нэмэгдэнэ.")}</p>
      ) : (
        <ul className="pro-stamps">
          {list.map((a) => (
            <li key={a.key} className={a.earnedAt ? "pro-stamp is-earned" : "pro-stamp"}>
              <div className="pro-stamp-ring">
                <span className="pro-stamp-emoji" aria-hidden="true">{STAMP[a.key] ?? "✦"}</span>
                <span className="pro-stamp-title">{uiText(a.title)}</span>
              </div>
              {a.earnedAt
                ? <p className="label pro-stamp-note">{dateOf(a.earnedAt)}</p>
                : <p className="muted pro-stamp-note pro-small">{uiText(a.description)}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ── 5: events I am going to ──────────────────────────────────────────
function Upcoming({list, own}: {list: EventItem[]; own: boolean}) {
  useSiteLanguage();
  const cache = useQueryClient();
  const [asking, setAsking] = useState<EventItem | null>(null);
  const cancel = useMutation({
    mutationFn: (eventId: number) => cancelRsvp({data: {eventId}}),
    onSuccess: async () => {
      setAsking(null);
      toast(uiText("Бүртгэл цуцлагдлаа"));
      await Promise.all([
        cache.invalidateQueries({queryKey: ["profile"]}),
        cache.invalidateQueries({queryKey: ["events"]}),
      ]);
    },
    onError: (e) => { setAsking(null); toastError(e); },
  });

  const status = (e: EventItem) =>
    e.my?.status === "waitlist"
      ? uiText("Хүлээлгийн жагсаалтад{0}", e.my.waitlistPosition ? ` · ${e.my.waitlistPosition}-р` : "")
      : e.my?.status === "maybe" ? uiText("Магадгүй") : uiText("Явна");

  return (
    <section className="pro-sec" aria-label={uiText("Миний бүртгэл")}>
      <div className="pro-sec-head"><h2>{uiText("Миний бүртгэл")}</h2></div>
      {list.length === 0 ? (
        <div className="empty">
          <p>{uiText("Ирэх гүйлтэд бүртгүүлээгүй байна.")}</p>
          <Link to="/events" search={{view: "upcoming"}} className="link">{uiText("Ирэх гүйлтүүдийг харах")}</Link>
        </div>
      ) : (
        <ul className="rows pro-rows">
          {list.map((e) => (
            <li key={e.id} className="pro-up">
              <p className="pro-when">
                <span>{fullDay(e.startsAt)}</span>
                <span className="muted num">{time(e.startsAt)}</span>
              </p>
              <div>
                <Link to="/events/$eventId" params={{eventId: String(e.id)}} className="pro-title">{e.title}</Link>
                <p className="muted pro-small">{e.place} · {status(e)}</p>
              </div>
              {own && (
                <button type="button" className="btn btn-quiet btn-small"
                  disabled={cancel.isPending} onClick={() => setAsking(e)}>{uiText("Бүртгэл цуцлах")}</button>
              )}
            </li>
          ))}
        </ul>
      )}
      {asking && (
        <Confirm
          title={uiText("Бүртгэлээ цуцлах уу?")}
          body={<>{asking.title}, {fullDay(asking.startsAt)} {time(asking.startsAt)}{uiText(". Суудал тань хүлээлгийн жагсаалтын дараагийн гүйгчид шилжинэ.")}</>}
          yes={cancel.isPending ? uiText("Цуцалж байна…") : uiText("Бүртгэл цуцлах")}
          onYes={() => { if (!cancel.isPending) cancel.mutate(asking.id); }}
          onNo={() => setAsking(null)} />
      )}
    </section>
  );
}

// ── 6: attendance history ────────────────────────────────────────────
function History({profile: p}: {profile: Profile}) {
  useSiteLanguage();
  const {history} = Route.useSearch();
  const all  = history === "all";
  const rows = all ? p.history : p.history.slice(0, HISTORY_SHORT);
  return (
    <section className="pro-sec" aria-label={uiText("Ирцийн түүх")}>
      <div className="pro-sec-head">
        <h2>{uiText("Ирцийн түүх")}</h2>
        <p className="label">{p.history.length} {uiText(" ирц")}</p>
      </div>
      {p.history.length === 0 ? (
        <div className="empty">
          <p>{uiText("Эхний ирц тань энд бичигдэнэ.")}</p>
          <Link to="/events" search={{view: "upcoming"}} className="link">{uiText("Ирэх гүйлтүүдийг харах")}</Link>
        </div>
      ) : (
        <>
          <ul className="rows pro-rows">
            {rows.map((r) => (
              <li key={`${r.eventId}-${r.date}`} className="pro-hist">
                <span className="num">{dateOf(r.date)}</span>
                <span>{r.title}</span>
                <span className="num pro-km">{km(r.distanceKm)} {uiText(" км")}</span>
              </li>
            ))}
          </ul>
          {p.history.length > HISTORY_SHORT && (
            <Link to="/profile" search={all ? {} : {history: "all"}} resetScroll={false} className="link pro-more">
              {all ? uiText("Сүүлийн 10-ыг харах") : uiText("Бүгдийг харах · {0}", p.history.length)}
            </Link>
          )}
        </>
      )}
    </section>
  );
}

// ── 7: my orders ─────────────────────────────────────────────────────
function Orders() {
  useSiteLanguage();
  const orders = useQuery({queryKey: ["orders"], queryFn: () => myOrders()});
  useEffect(() => { if (orders.error) toastError(orders.error); }, [orders.error]);
  const list = orders.data ?? [];
  return (
    <section className="pro-sec" aria-label={uiText("Захиалга")}>
      <div className="pro-sec-head"><h2>{uiText("Захиалга")}</h2></div>
      {orders.isPending ? (
        <p className="skeleton">{uiText("Ачааллаж байна…")}</p>
      ) : list.length === 0 ? (
        <div className="empty">
          <p>{uiText("Захиалга алга.")}</p>
          <a href={SHOP_URL} className="link">{uiText("7K хувцас үзэх")}</a>
        </div>
      ) : (
        <ul className="rows pro-rows">
          {list.map((o) => (
            <li key={o.id} className="pro-order">
              <span className="pro-code">{o.code}</span>
              <span className="pro-order-what">
                <span>{o.items.map((i) => `${i.name}${i.size ? ` · ${i.size}` : ""}${i.qty > 1 ? ` × ${i.qty}` : ""}`).join(", ")}</span>
                <span className="muted pro-small">{dateOf(o.createdAt)}</span>
              </span>
              <span className="pro-status" data-status={o.status}>{ORDER[o.status]}</span>
              <span className="num pro-total">{mnt(o.totalMnt)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
