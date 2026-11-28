import type {EventExperience, RsvpDetails} from "../lib/event-options";
import type {NativeRace} from "../lib/races/model";
// Shapes both sides share. Types only — safe to import anywhere.

/** user = гүйгч (runner). A visitor who is not signed in is a guest. */
export type Role = "admin" | "organizer" | "user";

export interface User {
  id    : number;
  email : string;
  name  : string;
  role  : Role;
  clubId: string;                     // «7K-0427»
}

// ── events ────────────────────────────────────────────────────────────
export type EventKind  = "weekly" | "race" | "social";
export type EventTheme = "dawn" | "ember" | "snow" | "night";
/** going beyond the capacity becomes waitlist on the server. */
export type RsvpStatus = "going" | "waitlist" | "maybe" | "declined" | "pending";

export interface MyRsvp {
  details?: RsvpDetails;
  status           : RsvpStatus | null;
  waitlistPosition : number | null;   // 1 = next in line
  checkedIn        : boolean;
}

export interface EventItem {
  revision?:number;
  endsAt?: string|null;
  cancelledAt?: string|null;
  experience?: EventExperience;
  countsVisible?: boolean;
  id            : number;
  title         : string;
  kind          : EventKind;
  theme         : EventTheme;
  startsAt      : string;             // ISO
  rsvpClosesAt  : string;             // effective RSVP deadline, ISO
  place         : string;
  mapQuery      : string;             // text for a maps search
  distanceKm    : number;
  feeMnt        : number;             // 0 = үнэгүй
  capacity      : number | null;      // null = no limit
  description   : string;
  coverUrl      : string | null;
  sticker       : string;             // one emoji shown on the invite
  goingCount    : number;
  waitlistCount : number;
  maybeCount    : number;
  seatsLeft     : number | null;      // null when there is no limit
  isDemo        : boolean;
  my            : MyRsvp | null;      // null for a guest
}

export interface EventGuest {
  distance?:string; pace?:string; plusOnes?:number;
  avatarUrl? : string|null;
  name      : string;
  clubId    : string;                 // «7K-0427»
  status    : RsvpStatus;
  checkedIn : boolean;
  isDemo    : boolean;
}

export interface EventComment {
  canEdit?:boolean; announcement?:boolean; reportCount?:number; editedAt?:string|null;
  avatarUrl? : string|null;
  id        : number;
  name      : string;
  clubId    : string;
  body      : string;
  createdAt : string;
  isDemo    : boolean;
}

export interface EventReaction {
  emoji : string;
  count : number;
  mine  : boolean;
}

export interface EventDetail extends EventItem {
  isDraft?:boolean;
  guestListVisible?: boolean;
  canPost?: boolean;
  hasMoreComments?:boolean;
  announcements?:EventComment[];
  guests      : EventGuest[];         // going first, then maybe, then waitlist
  comments    : EventComment[];       // newest first
  reactions   : EventReaction[];      // always the same fixed set, count may be 0
  checkinOpen : boolean;              // from 60 min before the start to 4 h after
}

// ── calendar of races in Mongolia ─────────────────────────────────────
export interface RaceItem {
  details?   : NativeRace;
  id         : number;
  title      : string;
  date       : string;                // YYYY-MM-DD (day 01 when dateApprox)
  dateApprox : boolean;               // only the month is known
  place      : string;
  distances  : string;                // «5 · 10 · 21 · 42 км»
  organizer  : string;
  url        : string | null;
  is7k       : boolean;
  eventId    : number | null;         // a 7K event one can register for
  isDemo     : boolean;
}

// ── profile ───────────────────────────────────────────────────────────
export interface WeekDot {
  date  : string;                     // the Saturday, YYYY-MM-DD
  state : "came" | "missed" | "next";
}

export interface Achievement {
  key         : string;
  title       : string;
  description : string;
  earnedAt    : string | null;        // null = not yet
}

export interface AttendanceRow {
  eventId    : number;
  title      : string;
  date       : string;                // ISO
  distanceKm : number;
}

export interface Profile {
  avatarUrl? : string|null;
  name         : string;
  clubId       : string;
  role         : Role;
  joinedAt     : string;
  stats        : {
    attendanceCount : number;
    totalKm         : number;
    streakWeeks     : number;
    bestStreakWeeks : number;
  };
  weeks        : WeekDot[];           // the last 12 Saturdays + the coming one
  achievements : Achievement[];
  history      : AttendanceRow[];     // newest first
  upcoming     : EventItem[];         // events I said going / waitlist to
  strava       : {connected: boolean};
  isDemo       : boolean;
}

// ── community ─────────────────────────────────────────────────────────
export interface Challenge {
  id           : number;
  title        : string;
  description  : string;
  targetKm     : number;
  startsOn     : string;              // YYYY-MM-DD
  endsOn       : string;
  participants : number;
  joined       : boolean;
  myKm         : number;              // from my attendance inside the dates
  sticker      : string;
  isDemo       : boolean;
}

export interface LeaderRow {
  avatarUrl? : string|null;
  rank       : number;
  name       : string;
  clubId     : string;
  km         : number;
  attendance : number;
  isMe       : boolean;
  isDemo     : boolean;
}

// ── shop ──────────────────────────────────────────────────────────────
export interface Product {
  id          : number;
  name        : string;
  description : string;
  priceMnt    : number;
  imageUrl    : string | null;
  sizes       : string[];             // [] = one size
  inStock     : boolean;
  isDemo      : boolean;
}

export type OrderStatus = "new" | "confirmed" | "ready" | "picked_up" | "cancelled";

export interface OrderLine {
  name     : string;
  size     : string;
  qty      : number;
  priceMnt : number;
}

export interface Order {
  id        : number;
  code      : string;                 // «7K-A1042» — said at the pickup point
  status    : OrderStatus;
  totalMnt  : number;
  createdAt : string;
  phone     : string;
  note      : string;
  items     : OrderLine[];
}

// ── admin ─────────────────────────────────────────────────────────────
export interface AdminEvent extends EventItem {
  rsvpDeadlineCustom: boolean;
  checkinCode  : string;              // 4 digits, said aloud at the finish table
  checkedCount : number;
  published    : boolean;
}

export interface RosterRow {
  details?:RsvpDetails; checkedAt?:string|null;
  userId    : number;
  name      : string;
  clubId    : string;
  status    : RsvpStatus | null;      // null = walked in without an rsvp
  checkedIn : boolean;
}

export interface AdminOrder extends Order {
  customerName  : string;
  customerEmail : string;
  clubId        : string;
}

export interface AdminProduct extends Product {
  published : boolean;
  sort      : number;
}

export interface AdminUser {
  id        : number;
  name      : string;
  email     : string;
  clubId    : string;
  role      : Role;
  createdAt : string;
  isDemo    : boolean;
}

export interface EventInput {
  endsAt?:string|null;
  experience?:EventExperience;
  id?         : number;
  title       : string;
  kind        : EventKind;
  theme       : EventTheme;
  startsAt    : string;               // ISO
  rsvpClosesAt: string | null;         // null = at start
  place       : string;
  mapQuery    : string;
  distanceKm  : number;
  feeMnt      : number;
  capacity    : number | null;
  description : string;
  coverUrl    : string | null;
  sticker     : string;
  published   : boolean;
}

export interface ProductInput {
  id?         : number;
  name        : string;
  description : string;
  priceMnt    : number;
  imageUrl    : string | null;
  sizes       : string[];
  inStock     : boolean;
  published   : boolean;
  sort        : number;
}

export interface RaceInput {
  id?        : number;
  title      : string;
  date       : string;
  dateApprox : boolean;
  place      : string;
  distances  : string;
  organizer  : string;
  url        : string | null;
  is7k       : boolean;
  eventId    : number | null;
}
