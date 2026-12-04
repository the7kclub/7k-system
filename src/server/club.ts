import {experienceOf} from "../lib/event-options";
import type {EventExperience} from "../lib/event-options";
import type {Knex} from "knex";
import type {
  Achievement, AttendanceRow, Challenge, EventItem, EventReaction, EventKind, EventTheme, MyRsvp,
  Profile, Role, RsvpStatus, WeekDot,
} from "./types";

// ⛔ Server only. Shared helpers of the club's server functions: imported
// INSIDE handlers (await import("./club")), never at the top of a file the
// browser also loads.

type Q = Knex | Knex.Transaction;

// ── club numbers ──────────────────────────────────────────────────────
/** 427 → «7K-0427» */
export const clubIdOf = (clubNo: number): string =>
  `7K-${String(clubNo).padStart(4, "0")}`;

/** The number a new real runner gets: one above the highest real runner,
 *  stepping over the numbers sample runners hold. Call it inside a
 *  transaction — it takes a lock so two sign-ups never get the same one. */
export async function nextClubNo(trx: Q): Promise<number> {
  await trx.raw("select pg_advisory_xact_lock(?)", [7_000_427]);
  const top = await trx("users").where({is_demo: false})
    .max<{max: number | null}>("club_no as max").first();
  let no = Number(top?.max ?? 0) + 1;
  const held = new Set((await trx("users").where("club_no", ">=", no)
    .pluck("club_no")).map(Number));
  while (held.has(no)) no += 1;
  return no;
}

// ── Ulaanbaatar calendar (UTC+8 all year) ─────────────────────────────
const UB_MS  = 8 * 3_600_000;
const DAY_MS = 86_400_000;

/** The Ulaanbaatar calendar day of a moment, YYYY-MM-DD. */
export const ubDay = (d: Date | string = new Date()): string =>
  new Date(new Date(d).getTime() + UB_MS).toISOString().slice(0, 10);

export const addDays = (ymd: string, n: number): string =>
  new Date(Date.parse(`${ymd}T00:00:00Z`) + n * DAY_MS).toISOString()
    .slice(0, 10);

/** 0 = Sunday … 6 = Saturday */
export const weekdayOf = (ymd: string): number =>
  new Date(`${ymd}T00:00:00Z`).getUTCDay();

/** The Monday of the Mon–Sun week a day is in. */
export const mondayOf = (ymd: string): string =>
  addDays(ymd, -((weekdayOf(ymd) + 6) % 7));

/** The first Saturday on or after a day. */
export const comingSaturday = (ymd: string): string =>
  addDays(ymd, (6 - weekdayOf(ymd) + 7) % 7);

/** A wall-clock time in Ulaanbaatar as a moment. */
export const ubMoment = (ymd: string, hh = 0, mm = 0): Date =>
  new Date(Date.parse(`${ymd}T00:00:00Z`) + (hh * 60 + mm) * 60_000 - UB_MS);

/** The first and the day after the last day of the Ulaanbaatar month. */
export function ubMonth(ymd: string = ubDay()): {from: Date; to: Date} {
  const [y, m] = ymd.split("-").map(Number);
  const next = m === 12 ? `${y + 1}-01-01`
    : `${y}-${String(m + 1).padStart(2, "0")}-01`;
  return {from: ubMoment(`${ymd.slice(0, 7)}-01`), to: ubMoment(next)};
}

export const iso = (d: Date | string): string => new Date(d).toISOString();

// ── events ────────────────────────────────────────────────────────────
export const CHECKIN_BEFORE_MS = 60 * 60_000;     // 60 min before the start
export const CHECKIN_AFTER_MS  = 4 * 3_600_000;   // … to 4 h after

export const checkinOpen = (startsAt: Date | string, now = Date.now()) => {
  const t = new Date(startsAt).getTime();
  return now >= t - CHECKIN_BEFORE_MS && now <= t + CHECKIN_AFTER_MS;
};

export interface EventRow {
  ends_at?: Date|string|null; cancelled_at?:Date|string|null; experience?:EventExperience; revision?:number;
  id           : number;
  title        : string;
  kind         : string;
  theme        : string;
  starts_at    : Date | string;
  rsvp_closes_at: Date | string | null;
  place        : string;
  map_query    : string;
  distance_km  : string | number;
  fee_mnt      : number;
  capacity     : number | null;
  description  : string;
  cover_url    : string | null;
  sticker      : string;
  checkin_code : string;
  published    : boolean;
  is_demo      : boolean;
  created_at   : Date | string;
}

/** Events as the pages see them: counts, seats left and — for a signed-in
 *  viewer — their own rsvp (a guest gets `my: null`). */
export async function eventItems(
  q      : Q,
  rows   : EventRow[],
  userId : number | null,
): Promise<EventItem[]> {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const viewer=userId?await q("users").where({id:userId}).first("role"):null;
  const staff=viewer?.role==="admin"||viewer?.role==="organizer";

  const counts = new Map<number, Record<string, number>>();
  for (const c of await q("rsvps").whereIn("event_id", ids)
    .groupBy("event_id", "status")
    .select("event_id", "status").select(q.raw("sum(1 + plus_ones) as n"))) {
    const m = counts.get(c.event_id) ?? {};
    m[c.status] = Number(c.n);
    counts.set(c.event_id, m);
  }

  const mine = new Map<number, MyRsvp>();
  if (userId != null) {
    for (const r of await q("rsvps").whereIn("event_id", ids)
      .where({user_id: userId}).select("event_id", "status", "details", "plus_ones", "notify"))
      mine.set(r.event_id, {status: r.status as RsvpStatus,
        waitlistPosition: null, checkedIn: false, details:{...r.details,plusOnes:r.plus_ones,notify:r.notify}});
    const waiting = [...mine].filter(([, m]) => m.status === "waitlist")
      .map(([id]) => id);
    if (waiting.length) {
      const pos = await q.select("event_id", "pos").from(
        q("rsvps").whereIn("event_id", waiting).where({status: "waitlist"})
          .select("event_id", "user_id", q.raw(
            "row_number() over (partition by event_id order by updated_at, id) as pos"))
          .as("w")).where({user_id: userId});
      for (const p of pos) mine.get(p.event_id)!.waitlistPosition =
        Number(p.pos);
    }
    for (const a of await q("attendance").whereIn("event_id", ids)
      .where({user_id: userId}).pluck("event_id")) {
      const m = mine.get(a) ?? {status: null, waitlistPosition: null,
        checkedIn: false};
      m.checkedIn = true;
      mine.set(a, m);
    }
  }

  return rows.map((r): EventItem => {
    const c     = counts.get(r.id) ?? {};
    const going = c.going ?? 0;
    const visible=experienceOf(r.experience).showCounts||staff;
    return {
      revision:r.revision??0,endsAt:r.ends_at ? iso(r.ends_at):null, cancelledAt:r.cancelled_at ? iso(r.cancelled_at):null,experience:experienceOf(r.experience),countsVisible:visible,
      id            : r.id,
      title         : r.title,
      kind          : r.kind as EventKind,
      theme         : r.theme as EventTheme,
      startsAt      : iso(r.starts_at),
      rsvpClosesAt  : iso(r.rsvp_closes_at ?? r.starts_at),
      place         : r.place,
      mapQuery      : r.map_query,
      distanceKm    : Number(r.distance_km),
      feeMnt        : Number(r.fee_mnt),
      capacity      : r.capacity == null ? null : Number(r.capacity),
      description   : r.description ?? "",
      coverUrl      : r.cover_url,
      sticker       : r.sticker,
      goingCount    : visible?going:0,
      waitlistCount : visible?(c.waitlist ?? 0):0,
      maybeCount    : visible?(c.maybe ?? 0):0,
      seatsLeft     : !visible||r.capacity == null ? null
        : Math.max(0, Number(r.capacity) - going),
      isDemo        : !!r.is_demo,
      my            : userId == null ? null : mine.get(r.id)
        ?? {status: null, waitlistPosition: null, checkedIn: false},
    };
  });
}

/** One event as the pages see it; an error when there is no such event. */
export async function eventItem(
  q: Q, id: number, userId: number | null,
): Promise<EventItem> {
  const row = await q<EventRow>("events").where({id}).first();
  if (!row) throw new Error("Эвент олдсонгүй");
  return (await eventItems(q, [row], userId))[0];
}

/** Moves the waitlist up into the free seats, first in line first. */
export async function promoteWaitlist(trx: Q, event: EventRow): Promise<void> {
  if (!event.published || event.cancelled_at || new Date(event.rsvp_closes_at ?? event.starts_at).getTime() <= Date.now() || new Date(event.starts_at).getTime() <= Date.now()) return;
  const waiting = await trx("rsvps").where({event_id:event.id,status:"waitlist"}).orderBy([{column:"updated_at"},{column:"id"}]);
  const used=Number((await trx("rsvps").where({event_id:event.id,status:"going"}).select(trx.raw("coalesce(sum(1+plus_ones),0) as n")).first())?.n??0);
  let free=event.capacity==null?Infinity:Number(event.capacity)-used;
  for(const r of waiting){const seats=1+r.plus_ones;if(seats>free)break;
    await trx("rsvps").where({id:r.id}).update({status:"going",updated_at:trx.fn.now()});free-=seats;
    await (await import("./event-notifications")).notify(trx,event.id,r.user_id,"promotion",`promotion:${r.id}:${new Date(r.updated_at).toISOString()}`);
  }
}

/** The fixed set of reactions on an invite. */
export const REACTIONS = ["\ud83d\udd25", "\ud83e\udd76", "\u2615", "\ud83d\udc5f", "\ud83d\ude4c"];

export async function reactionsOf(
  q: Q, eventId: number, userId: number | null,
): Promise<EventReaction[]> {
  const rows: {emoji: string; n: string; mine: boolean}[] =
    await q("event_reactions").where({event_id: eventId})
      .groupBy("emoji")
      .select("emoji", q.raw("count(*) as n"),
        q.raw("bool_or(user_id = ?) as mine", [userId ?? 0]));
  return REACTIONS.map((emoji) => {
    const r = rows.find((x) => x.emoji === emoji);
    return {emoji, count: Number(r?.n ?? 0), mine: !!r?.mine};
  });
}

// ── challenges ────────────────────────────────────────────────────────
export interface ChallengeRow {
  id          : number;
  title       : string;
  description : string;
  target_km   : number;
  starts_on   : string;
  ends_on     : string;
  sticker     : string;
  is_demo     : boolean;
}

/** Challenges with their member counts and — for a signed-in viewer —
 *  whether they joined and their km of attended runs inside the dates. */
export async function challenges(
  q: Q, rows: ChallengeRow[], userId: number | null,
): Promise<Challenge[]> {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const counts = new Map<number, number>();
  for (const c of await q("challenge_members").whereIn("challenge_id", ids)
    .groupBy("challenge_id").select("challenge_id")
    .count<{challenge_id: number; n: string}[]>("* as n"))
    counts.set(c.challenge_id, Number(c.n));

  const joined = new Set<number>();
  let runs: {starts_at: Date | string; distance_km: string | number}[] = [];
  if (userId != null) {
    for (const id of await q("challenge_members").whereIn("challenge_id", ids)
      .where({user_id: userId}).pluck("challenge_id")) joined.add(id);
    const from = rows.reduce((m, r) => r.starts_on < m ? r.starts_on : m,
      rows[0].starts_on);
    const to   = rows.reduce((m, r) => r.ends_on > m ? r.ends_on : m,
      rows[0].ends_on);
    runs = await q("attendance as a").join("events as e", "e.id", "a.event_id")
      .where("a.user_id", userId)
      .where("e.starts_at", ">=", ubMoment(from))
      .where("e.starts_at", "<", ubMoment(addDays(to, 1)))
      .select("e.starts_at", "e.distance_km");
  }

  return rows.map((r): Challenge => {
    const km = runs.filter((a) => {
      const d = ubDay(a.starts_at);
      return d >= r.starts_on && d <= r.ends_on;
    }).reduce((s, a) => s + Number(a.distance_km), 0);
    return {
      id           : r.id,
      title        : r.title,
      description  : r.description ?? "",
      targetKm     : Number(r.target_km),
      startsOn     : r.starts_on,
      endsOn       : r.ends_on,
      participants : counts.get(r.id) ?? 0,
      joined       : joined.has(r.id),
      myKm         : Math.round(km * 100) / 100,
      sticker      : r.sticker,
      isDemo       : !!r.is_demo,
    };
  });
}

// ── profile ───────────────────────────────────────────────────────────
export interface ProfileUser {
  id         : number;
  name       : string;
  role       : string;
  club_no    : number;
  is_demo    : boolean;
  created_at : Date | string;
}

const ACHIEVEMENTS: {key: string; title: string; description: string}[] = [
  {key: "first-7k",     title: "Анхны 7 км",
    description: "Клубын гүйлтэд анх удаа ирц бүртгүүлсэн"},
  {key: "ten",          title: "10 ирц",
    description: "Клубын гүйлтэд 10 удаа ирсэн"},
  {key: "twenty-five",  title: "25 ирц",
    description: "Клубын гүйлтэд 25 удаа ирсэн"},
  {key: "streak-4",     title: "4 долоо хоног тасралтгүй",
    description: "Дөрвөн долоо хоног дараалан гүйлтэд ирсэн"},
  {key: "winter",       title: "Өвлийн гүйгч",
    description: "11–2-р сарын хүйтэнд гүйлтэд ирсэн"},
  {key: "race",         title: "Уралдааны дугаар",
    description: "7K-ийн уралдаанд дугаар зүүж гүйсэн"},
];

/** A runner's profile as myProfile and sampleProfile show it. `viewerId`
 *  fills `my` on the upcoming events (null for a guest). */
export async function buildProfile(
  q: Q, u: ProfileUser, viewerId: number | null, membersOnly = false,
): Promise<Profile> {
  const att: {event_id: number; title: string; kind: string;
    starts_at: Date | string; distance_km: string | number;
    checked_at: Date | string}[] = await q("attendance as a")
    .join("events as e", "e.id", "a.event_id")
    .where("a.user_id", u.id)
    .modify(query=>{if(membersOnly){query.where("e.published",true);if(viewerId!==u.id)query.whereRaw("coalesce(e.experience->>'guestList','members') = 'members'").whereRaw("coalesce(e.experience->>'visibility','public') = 'public'");}})
    .orderBy("e.starts_at", "asc")
    .select("a.event_id", "e.title", "e.kind", "e.starts_at", "e.distance_km",
      "a.checked_at");

  const today  = ubDay();
  const coming = comingSaturday(today);
  const weekOf = new Map<string, string>();       // monday → first checked_at
  for (const a of att) {
    const w = mondayOf(ubDay(a.starts_at));
    if (!weekOf.has(w)) weekOf.set(w, iso(a.checked_at));
  }

  const weeks: WeekDot[] = [];
  for (let i = 12; i >= 1; i--) {
    const sat = addDays(coming, -7 * i);
    weeks.push({date: sat, state: weekOf.has(mondayOf(sat)) ? "came"
      : "missed"});
  }
  weeks.push({date: coming, state: weekOf.has(mondayOf(coming)) ? "came"
    : "next"});

  // The streak ends at the latest past week (this week counts once it is
  // already done).
  let streak = 0;
  let w = mondayOf(coming);
  if (!weekOf.has(w)) w = addDays(w, -7);
  while (weekOf.has(w)) { streak += 1; w = addDays(w, -7); }

  let best = 0;
  let run  = 0;
  let prev = "";
  let streak4At: string | null = null;
  for (const m of [...weekOf.keys()].sort()) {
    run  = prev && addDays(prev, 7) === m ? run + 1 : 1;
    prev = m;
    best = Math.max(best, run);
    if (run === 4 && !streak4At) streak4At = weekOf.get(m)!;
  }

  const nth = (n: number) => att[n - 1] ? iso(att[n - 1].checked_at) : null;
  const winter = att.find((a) =>
    [11, 12, 1, 2].includes(Number(ubDay(a.starts_at).slice(5, 7))));
  const race = att.find((a) => a.kind === "race");
  const earned: Record<string, string | null> = {
    "first-7k"    : nth(1),
    "ten"         : nth(10),
    "twenty-five" : nth(25),
    "streak-4"    : streak4At,
    "winter"      : winter ? iso(winter.checked_at) : null,
    "race"        : race ? iso(race.checked_at) : null,
  };
  const achievements: Achievement[] = ACHIEVEMENTS.map((a) =>
    ({...a, earnedAt: earned[a.key]}));

  const history: AttendanceRow[] = att.slice().reverse().map((a) => ({
    eventId    : a.event_id,
    title      : a.title,
    date       : iso(a.starts_at),
    distanceKm : Number(a.distance_km),
  }));

  const upcomingRows = await q<EventRow>("events as e")
    .join("rsvps as r", "r.event_id", "e.id")
    .where("r.user_id", u.id).whereIn("r.status", ["going", "waitlist", "pending"])
    .modify(query=>{if(membersOnly)query.whereRaw("false");})
    .where("e.published", true)
    .where("e.starts_at", ">", new Date(Date.now() - CHECKIN_AFTER_MS))
    .orderBy("e.starts_at", "asc").select("e.*");

  const totalKm = att.reduce((s, a) => s + Number(a.distance_km), 0);
  const strava = viewerId === u.id ? await q("strava_accounts").where({user_id:u.id}).first("user_id") : null;
  return {
    avatarUrl: await (await import("./member-store")).memberAvatar(q,u.id),
    name     : u.name,
    clubId   : clubIdOf(u.club_no),
    role     : u.role as Role,
    joinedAt : iso(u.created_at),
    stats    : {
      attendanceCount : att.length,
      totalKm         : Math.round(totalKm * 100) / 100,
      streakWeeks     : streak,
      bestStreakWeeks : best,
    },
    weeks,
    achievements,
    history,
    upcoming : await eventItems(q, upcomingRows, viewerId),
    strava   : {connected: !!strava},
    isDemo   : !!u.is_demo,
  };
}
