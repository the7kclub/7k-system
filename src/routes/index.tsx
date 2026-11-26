import {useEffect, useLayoutEffect, useRef, useState} from "react";
import {Link, createFileRoute} from "@tanstack/react-router";
import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import gsap             from "gsap";
import {ScrollTrigger}  from "gsap/ScrollTrigger";
import {useAuth, useLoginGate} from "../lib/auth";
import {SHOP_URL} from "../lib/links";
import {DemoChip, toast, toastError} from "../components/ui";
import {
  dayMonth, fee, fullDay, mapLink, mnt, parts, shortDay, time, weekday,
} from "../lib/format";
import {cancelRsvp, listEvents, rsvp} from "../server/events";
import {listRaces}                    from "../server/calendar";
import {myProfile, sampleProfile}     from "../server/profile";
import {listProducts}                 from "../server/shop";
import type {EventItem, Profile, WeekDot} from "../server/types";

export const Route = createFileRoute("/")({
  component: Home,
});

const CURTAIN_KEY = "7k-curtain";
const MOTION      = "(prefers-reduced-motion: no-preference)";

/** 7 → «7», 7.5 → «7.5» */
const km = (n: number): string => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const shifted = (iso: string, minutes: number): Date =>
  new Date(new Date(iso).getTime() + minutes * 60_000);
const atGate = (place: string): boolean => /гол хаалга/i.test(place);

/** What the register button and the seats line say for this event. */
function stateOf(e: EventItem) {
  const mine = e.my?.status ?? null;
  const inIt = mine === "going" || mine === "waitlist";
  const full = e.seatsLeft === 0;
  const button = inIt ? "Бүртгэл цуцлах"
    : full ? "Хүлээлгийн жагсаалтад орох" : "Гүйлтэд бүртгүүлэх";
  const seats = mine === "going" ? "Та бүртгүүллээ"
    : mine === "waitlist" ? `Хүлээлгийн жагсаалтын ${e.my?.waitlistPosition ?? 1}-т`
    : e.seatsLeft === null ? "Суудал хязгааргүй"
    : full ? "Суудал дүүрсэн" : `${e.seatsLeft} суудал үлдсэн`;
  return {mine, inIt, full, button, seats};
}

function Home() {
  const {user, loading} = useAuth();
  const gate  = useLoginGate();
  const cache = useQueryClient();

  const events   = useQuery({queryKey: ["events"], queryFn: () => listEvents()});
  const races    = useQuery({
    queryKey : ["races", 2027],
    queryFn  : () => listRaces({data: {year: 2027}}),
  });
  const profile  = useQuery({
    queryKey : user ? ["profile"] : ["profile", "sample"],
    queryFn  : () => (user ? myProfile() : sampleProfile()),
    enabled  : !loading,
  });
  const products = useQuery({queryKey: ["products"], queryFn: () => listProducts()});

  const next   = events.data?.[0];
  const others = events.data?.slice(1, 3) ?? [];
  // «Бямбын өглөө» describes the Saturday run, whichever event comes first.
  const sat = events.data?.find((e) => e.kind === "weekly" && parts(e.startsAt).wd === 6);

  const register = useMutation({
    mutationFn : (e: EventItem) => (stateOf(e).inIt
      ? cancelRsvp({data: {eventId: e.id}})
      : rsvp({data: {eventId: e.id, status: "going"}})),
    onSuccess  : (now, before) => {
      if (stateOf(before).inIt) toast("Бүртгэл цуцлагдлаа");
      else toast(now.my?.status === "waitlist"
        ? "Хүлээлгийн жагсаалтад орлоо" : "Та бүртгүүллээ");
      void cache.invalidateQueries({queryKey: ["events"]});
      void cache.invalidateQueries({queryKey: ["profile"]});
    },
    onError    : toastError,
  });
  const onRegister = () => {
    if (!next || !gate()) return;
    register.mutate(next);
  };

  // ── motion ──────────────────────────────────────────────────────────
  const root = useRef<HTMLElement>(null);
  const [curtain, setCurtain] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return !sessionStorage.getItem(CURTAIN_KEY) && window.matchMedia(MOTION).matches;
    } catch {
      return false;
    }
  });
  const opens = useRef(curtain);

  useLayoutEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia(root);
    mm.add(MOTION, () => {
      const tl = gsap.timeline();
      let at = 0;
      if (opens.current) {
        // the7k.club's own opening: the two halves slide apart
        try { sessionStorage.setItem(CURTAIN_KEY, "1"); } catch { /* private mode */ }
        tl.to(".home-curtain-l", {xPercent: -100, duration: 1.1, ease: "power3.inOut"}, .25)
          .to(".home-curtain-r", {xPercent: 100, duration: 1.1, ease: "power3.inOut"}, .25)
          .add(() => { opens.current = false; setCurtain(false); });
        at = .7;
      }
      // the picture settles from close up, the headline comes into focus
      tl.from(".home-hero-img", {scale: 1.14, duration: 2.8, ease: "power2.out"}, at)
        .from(".home-hero h1", {filter: "blur(18px)", opacity: 0, duration: 2, ease: "power2.out"}, at + .25)
        .from(".home-hero-label, .home-hero-lead, .home-hero-intent",
          {opacity: 0, duration: 1.4, stagger: .15}, at + 1.1);
      // the next section slides over the picture, which drifts a little
      gsap.to(".home-hero-img", {yPercent: -6, ease: "none",
        scrollTrigger: {trigger: ".home-morning", start: "top bottom", end: "top top", scrub: true}});
      // the morning route: the line is drawn as you scroll
      const route = root.current?.querySelector<HTMLElement>(".home-route");
      route?.style.setProperty("--h", `${route.offsetHeight - 56}px`);
      gsap.fromTo(".home-route i", {scaleY: 0}, {scaleY: 1, ease: "none",
        scrollTrigger: {trigger: ".home-route", start: "top 70%", end: "bottom 60%", scrub: true}});
      gsap.fromTo(".home-morning figure img", {scale: 1.12}, {scale: 1, ease: "none",
        scrollTrigger: {trigger: ".home-morning", start: "top bottom", end: "bottom top", scrub: true}});
      return () => route?.style.removeProperty("--h");
    });
    // the finish-table picture grows from a small frame to the full screen
    const expand = (from: string) => () => {
      gsap.fromTo(".home-expand img",
        {clipPath: from, scale: 1.18},
        {clipPath: "inset(0% 0% 0% 0% round 0px)", scale: 1, ease: "none",
          scrollTrigger: {trigger: ".home-expand", start: "top top", end: "bottom bottom", scrub: true}});
    };
    mm.add(`${MOTION} and (max-width: 760px)`, expand("inset(24% 9% 24% 9% round 8px)"));
    mm.add(`${MOTION} and (min-width: 761px)`, expand("inset(20% 26% 20% 26% round 8px)"));
    return () => mm.revert();
  }, []);

  // Rows arriving change the page's height: the scroll marks move with it.
  useEffect(() => {
    ScrollTrigger.refresh();
  }, [events.data, races.data, profile.data, products.data]);

  // ── words built from the data ───────────────────────────────────────
  const headline = next ? `${weekday(next.startsAt)}, ${time(next.startsAt)}.` : "Бямба, 09:00.";
  const second   = !next || atGate(next.place)
    ? "Гол хаалган дээр." : `Хамтдаа ${km(next.distanceKm)} км.`;
  const lead = !next
    ? "Долоо хоног бүрийн 7 км. Үндэсний цэцэрлэгт хүрээлэнгийн гол хаалганаас гарна. Үнэгүй."
    : next.kind === "weekly"
      ? `Долоо хоног бүрийн ${km(next.distanceKm)} км. ${/гол хаалга$/i.test(next.place)
        ? next.place.replace(/хаалга$/i, "хаалганаас гарна") : next.place}. ${
        next.feeMnt > 0 ? `Хураамж ${mnt(next.feeMnt)}` : "Үнэгүй"}.`
      : `${next.title}. ${next.place}. ${next.feeMnt > 0 ? `Хураамж ${mnt(next.feeMnt)}` : "Үнэгүй"}.`;
  const later = (races.data ?? []).filter((r) => r.date >= todayKey())
    .slice(0, 5).map((r) => `${parts(r.date).m}-р сард ${r.title}`);
  const state = next ? stateOf(next) : null;

  return (
    <main className="home" ref={root}>
      {curtain && <>
        <div className="home-curtain home-curtain-l" aria-hidden="true" />
        <div className="home-curtain home-curtain-r" aria-hidden="true" />
      </>}

      <section className="home-hero" aria-label="Дараагийн гүйлт">
        <img className="home-hero-img" src="/img/2-hero.png" width={1536} height={1024}
          alt="Өвлийн үүрээр Туул голын дагуух цантсан замаар гүйж яваа бүлэг хүн, араас нь авсан зураг" />
        <div className="wrap home-hero-words">
          <p className="label home-hero-label">Улаанбаатар · Гүйлтийн клуб</p>
          <h1>{headline}<br /><span className="serif">{second}</span></h1>
          <p className="home-hero-lead">{lead}</p>
          <p className="home-hero-intent">
            {next
              ? <Link className="link" to="/events/$eventId" params={{eventId: String(next.id)}}>Анх удаа ирэх бол</Link>
              : <Link className="link" to="/events">Анх удаа ирэх бол</Link>}
            <a className="link" href={SHOP_URL}>Хувцас үзэх</a>
          </p>
        </div>
        <div className="home-course" aria-hidden="true">
          <svg viewBox="0 0 240 320" fill="none"><rect x="15" y="15" width="210" height="290" rx="105" /><rect x="30" y="30" width="180" height="260" rx="90" /><rect x="45" y="45" width="150" height="230" rx="75" /><path d="M120 15v70" /></svg>
          <span>Нэг зам.<br /><i>Олон хэмнэл.</i></span>
        </div>
      </section>

      <section className="home-morning">
        <div className="wrap">
          <figure>
            <img src="/img/2-laces.png" width={1536} height={1024} loading="lazy"
              alt="Цантсан асфальтан дээр гүйлтийн гутлынхаа үдээсийг боож буй гар" />
          </figure>
          <div className="home-morning-text">
            <p className="label">Арга хэмжээ · {sat?.title ?? "Бямба гарагийн 7 км"}</p>
            <h2>Бямбын өглөө ийм дарааллаар өнгөрнө</h2>
            <ol className="home-route">
              <li>
                <i aria-hidden="true" />
                <div className="t">{sat ? time(shifted(sat.startsAt, -15)) : "08:45"}</div>
                <h3>Гол хаалган дээр цугларна</h3>
                <p>Зохион байгуулагчид 7K ID-гаа хэлээд ирцээ газар дээр нь бүртгүүлнэ.</p>
              </li>
              <li>
                <div className="t">{sat ? time(sat.startsAt) : "09:00"}</div>
                <h3>Хамтдаа гарна</h3>
                <p>Хурдаараа гурван бүлэг болно. Хэн ч ганцаараа хоцрохгүй.</p>
              </li>
              <li>
                <div className="t">{(sat?.distanceKm ?? 7).toFixed(2)} км</div>
                <h3>Туул голын дагуух замаар</h3>
                <p>Хүрээлэнгийн замаар тойроод гол хаалган дээрээ эргэж ирнэ.</p>
              </li>
              <li>
                <div className="t">{sat ? time(shifted(sat.startsAt, 50)) : "09:50"}</div>
                <h3>Барианы ширээ, халуун цай</h3>
                <p>Ирц тань 7K ID-д бичигдэж, түүхэнд тань үлдэнэ.</p>
              </li>
            </ol>
            <div className="home-full">
              <h3>{sat?.capacity ?? 60} суудал дүүрвэл</h3>
              <p>Товч «Хүлээлгийн жагсаалтад орох» болж өөрчлөгдөнө. Суудал суларвал дарааллаараа таных болно.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="home-runs">
        <div className="wrap">
          <div className="home-runs-head">
            <p className="label">Календарь · Бямбаас гадна</p>
            {others.some((e) => e.isDemo) && <DemoChip />}
          </div>
          {events.isPending && <p className="home-runs-none">Ачааллаж байна…</p>}
          {!events.isPending && others.length === 0 && (
            <p className="home-runs-none">Одоогоор өөр гүйлт товлогдоогүй байна.</p>
          )}
          {others.map((e) => (
            <article className="home-run" key={e.id}>
              <div className="home-run-when">
                {e.kind === "race" ? dayMonth(e.startsAt) : `${weekday(e.startsAt)}, ${time(e.startsAt)}`}
              </div>
              <div className="home-run-what">
                <h3>{e.title}</h3>
                {e.kind === "race" && e.feeMnt > 0
                  ? <p>{weekday(e.startsAt)} · хураамж <span className="price">{mnt(e.feeMnt)}</span></p>
                  : <p>{e.kind === "race" ? weekday(e.startsAt) : dayMonth(e.startsAt)} · {e.place} · {fee(e.feeMnt)}</p>}
              </div>
              <Link className="link home-run-go" to="/events/$eventId" params={{eventId: String(e.id)}}>
                {e.kind === "race" ? "Уралдаанд бүртгүүлэх"
                  : e.kind === "weekly" ? "Гүйлтэд бүртгүүлэх" : "Арга хэмжээг үзэх"}
              </Link>
            </article>
          ))}
          <p className="home-later">
            {later.length > 0 && <>Цаашид Монголд: {later.join(" · ")}. </>}
            <Link className="link" to="/calendar">Календарь нээх</Link>
          </p>
        </div>
      </section>

      <section className="home-expand" aria-label="Барианы ширээ">
        <div className="home-expand-stick">
          <img src="/img/2-tea.png" width={1536} height={1024} loading="lazy"
            alt="Барианы ширээний дэргэд бээлийтэй гарт уур савссан цаасан аягатай халуун цай" />
        </div>
      </section>

      <section className="home-history">
        <div className="wrap">
          <div className="home-history-intro">
            <h2>Ирсэн гүйлт бүр түүхэнд үлдэнэ</h2>
            <p>Гүйгч бүр 7K ID-тай. Барианы ширээн дээр ирцээ бүртгүүлэх бүрд нэг цэг нэмэгдэнэ.</p>
          </div>
          <History profile={profile.data} />
        </div>
      </section>

      <section className="home-shop">
        <div className="wrap">
          <div className="home-shop-head">
            <p className="label">Дэлгүүр · 7K хувцас</p>
            {products.data?.some((p) => p.isDemo) && <DemoChip />}
          </div>
          <h2>Хүйтэнд гүйдэг хүний хувцас, цамцнаас оймс хүртэл{products.data && products.data.length !== 6 ? "" : " зургаа"}</h2>
        </div>
        <div className="home-strip" tabIndex={0} aria-label="Бараа, үнэ">
          {products.isPending && <p className="home-strip-wait">Ачааллаж байна…</p>}
          {products.data?.length === 0 && <p className="home-strip-wait">Бараа удахгүй нэмэгдэнэ.</p>}
          {products.data?.map((p) => (
            <a key={p.id} href={SHOP_URL}>
              <span className="n">{p.name}</span>
              <span className="price">{mnt(p.priceMnt)}</span>
            </a>
          ))}
        </div>
        <div className="wrap">
          <p className="home-pickup">
            <b>Авах цэг:</b> Хан-Уул дүүрэг, 11-р хороо, Зайсангийн гудамж. Даваа–Бямба 11:00–20:00.
            Утас <a className="link" href="tel:77072026">7707-2026</a>
          </p>
        </div>
      </section>

      <section className="home-close">
        <div className="wrap">
          <p className="label">
            {next
              ? `${fullDay(next.startsAt)} · ${time(next.startsAt)} · ${fee(next.feeMnt)}`
              : "Бямба бүр · 09:00 · үнэгүй"}
          </p>
          <a className="home-addr" target="_blank" rel="noopener"
            href={mapLink(next ? next.mapQuery || next.place : "Үндэсний цэцэрлэгт хүрээлэн")}>
            <span>{next ? next.place : "Үндэсний цэцэрлэгт хүрээлэн, гол хаалга"}</span>
          </a>
          <div className="home-close-row">
            {next && state ? <>
              <button type="button" className={`btn${state.inIt ? " btn-quiet" : ""}`}
                aria-pressed={state.inIt} disabled={register.isPending} onClick={onRegister}>
                {state.button}
              </button>
              <span className="label">
                {state.mine === "going"
                  ? `${time(shifted(next.startsAt, -15))}-д цугларна — тэнд уулзъя`
                  : state.mine === "waitlist" ? state.seats
                  : next.capacity === null || next.seatsLeft === null ? "Суудал хязгааргүй"
                  : state.full ? "Суудал дүүрсэн — хүлээлгийн жагсаалт нээлттэй"
                  : `${next.capacity} суудлаас ${next.seatsLeft} нь үлдсэн`}
              </span>
            </> : (
              <Link className="btn" to="/events">Арга хэмжээ үзэх</Link>
            )}
          </div>
        </div>
      </section>

      {next && state && (
        <FloatBar event={next} state={state} busy={register.isPending}
          delay={opens.current ? 2.2 : 1.5} onRegister={onRegister} />
      )}
    </main>
  );
}

/** Today in Ulaanbaatar as YYYY-MM-DD. */
function todayKey(): string {
  const p = parts(new Date());
  return `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
}

/** The white bar that stays with you: date · place · seats left · the action. */
function FloatBar({event, state, busy, delay, onRegister}: {
  event      : EventItem;
  state      : ReturnType<typeof stateOf>;
  busy       : boolean;
  delay      : number;
  onRegister : () => void;
}) {
  const bar   = useRef<HTMLDivElement>(null);
  const first = useRef(delay);
  useLayoutEffect(() => {
    const mm = gsap.matchMedia();
    mm.add(MOTION, () => {
      gsap.from(bar.current, {yPercent: 140, duration: 1, delay: first.current, ease: "power3.out"});
    });
    return () => mm.revert();
  }, []);
  return (
    <div className="home-float" ref={bar} role="region" aria-label="Дараагийн гүйлтэд бүртгүүлэх">
      <div>
        <strong>
          <span className="only-desk">{fullDay(event.startsAt)} · {time(event.startsAt)}</span>
          <span className="only-phone">{weekday(event.startsAt)} · {time(event.startsAt)}</span>
        </strong>
        <span className="sub only-desk">{event.place} · {km(event.distanceKm)} км</span>
        <span className="sub only-phone">{state.seats}</span>
      </div>
      <div className="home-float-seats">
        <strong>{state.seats}</strong>
        <span className="sub">
          {event.capacity !== null ? `${event.capacity} суудлаас · ` : ""}{fee(event.feeMnt)}
          {event.isDemo && <DemoChip />}
        </span>
      </div>
      <button type="button" className={`btn${state.inIt ? " btn-quiet" : ""}`}
        aria-pressed={state.inIt} disabled={busy} onClick={onRegister}>
        {state.button}
      </button>
    </div>
  );
}

/** 7K ID, the dots of the last Saturdays, achievements, the challenge, Strava. */
function History({profile}: {profile: Profile | undefined}) {
  if (!profile) {
    return (
      <div className="home-idline">
        <p className="label">Профайл</p>
        <p>Ачааллаж байна…</p>
      </div>
    );
  }
  const earned = profile.achievements.filter((a) => a.earnedAt).map((a) => a.title);
  return (
    <>
      <div className="home-idline">
        <p className="label">Профайл {profile.isDemo && <DemoChip />}</p>
        <Link className="home-id" to="/profile">{profile.clubId}</Link>
        <p>
          {profile.name} · {profile.stats.attendanceCount} ирц · {km(profile.stats.totalKm)} км
          {" · "}{profile.stats.streakWeeks} долоо хоног тасралтгүй
        </p>
      </div>
      <div className="home-weeks" aria-label={`Сүүлийн ${Math.max(profile.weeks.length - 1, 0)} бямба гарагийн ирц`}>
        <Dots weeks={profile.weeks} streak={profile.stats.streakWeeks} />
      </div>
      <div className="home-facts">
        <div>
          <p className="k">Амжилт</p>
          <p className={`v${earned.length ? "" : " off"}`}>
            {earned.length ? earned.join(" · ") : "Анхны гүйлтийн дараа эхнийх нь нээгдэнэ."}
          </p>
        </div>
        <div>
          <p className="k">Хамт олны сорилт</p>
          <p className="v">Арванхоёрдугаар сард 70 км. <Link className="link" to="/community">Сорилтод нэгдэх</Link></p>
        </div>
        <div>
          <p className="k">Strava</p>
          <p className="v off">Идэвхгүй — холбогдоогүй. Холбох хүртэл Strava-гийн үзүүлэлт харагдахгүй.</p>
        </div>
      </div>
    </>
  );
}

const WORDS: Record<WeekDot["state"], string> = {
  came: "ирсэн", missed: "ирээгүй", next: "энэ бямба",
};

function Dots({weeks, streak}: {weeks: WeekDot[]; streak: number}) {
  const last = weeks.length - 1;
  // the run of «came» that ends at the latest past Saturday
  let end = last;
  while (end >= 0 && weeks[end].state === "next") end--;
  let run = 0;
  while (end - run >= 0 && weeks[end - run].state === "came") run++;
  const streakAt = run >= 3 ? end - Math.floor(run / 3) : -1;
  const misses   = weeks.filter((w) => w.state === "missed").length;
  return (
    <ol className="home-dots">
      {weeks.map((w, i) => {
        const mid   = i > 0 && i < last;
        const label = i === 0 ? shortDay(w.date)
          : w.state === "next" ? "энэ бямба"
          : i === streakAt && mid ? `${Math.max(streak, run)} долоо хоног тасралтгүй`
          : w.state === "missed" && mid && misses <= 2 && Math.abs(i - streakAt) >= 3 ? "ирээгүй"
          : null;
        return (
          <li key={w.date} aria-label={`${dayMonth(w.date)} — ${WORDS[w.state]}`}
            className={[w.state === "missed" ? "miss" : w.state === "next" ? "next" : "", mid ? "mid" : ""].join(" ").trim() || undefined}>
            {label && <em>{label}</em>}
          </li>
        );
      })}
    </ol>
  );
}
