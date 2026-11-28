import {z}              from "zod";
import {createServerFn} from "@tanstack/react-start";
import type {Knex}      from "knex";
import type {
  AdminEvent, AdminOrder, AdminProduct, AdminUser, OrderLine, OrderStatus,
  RaceItem, Role, RosterRow, RsvpStatus, User,
} from "./types";

// The club's back office: organizers run events and the finish table,
// admins also the shop, the race calendar, the people and the sample data.
//
// ⛔ This file is loaded by the browser too — only the handlers are cut
// out of it. Everything server-side is imported INSIDE a handler.

// ── access ────────────────────────────────────────────────────────────
/** Organizer or admin, else an error. */
async function staff(): Promise<User> {
  const user = await (await import("./session")).requireUser();
  if (user.role !== "admin" && user.role !== "organizer")
    throw new Error("Эрх хүрэхгүй байна");
  return user;
}

/** Admin only, else an error. */
async function adminOnly(): Promise<User> {
  const user = await (await import("./session")).requireUser();
  if (user.role !== "admin") throw new Error("Эрх хүрэхгүй байна");
  return user;
}

async function knexOf(): Promise<Knex> {
  return (await import("./db")).db();
}

// ── helpers (pure; safe in the browser bundle) ────────────────────────
const clubIdOf = (clubNo: number | null | undefined, id: number) =>
  "7K-" + String(clubNo ?? id).padStart(4, "0");

const iso = (d: Date | string) =>
  d instanceof Date ? d.toISOString() : new Date(d).toISOString();

const sizesOf = (v: unknown): string[] => {
  const a = typeof v === "string" ? (() => {
    try { return JSON.parse(v) as unknown; } catch { return []; }
  })() : v;
  return Array.isArray(a) ? a.map(String) : [];
};

/** % and _ typed by a person are letters, not wildcards. */
const likeOf = (q: string) => "%" + q.replace(/[\\%_]/g, (c) => "\\" + c) + "%";

const Id = z.number().int().positive();
const Ok = {ok: true} as const;

// ── events ────────────────────────────────────────────────────────────
interface EventRow {
  revision?:number; ends_at?:Date|string|null; cancelled_at?:Date|string|null; experience?:import("../lib/event-options").EventExperience;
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
  description  : string | null;
  cover_url    : string | null;
  sticker      : string;
  checkin_code : string;
  published    : boolean;
  is_demo      : boolean;
}

/** Events with their counts: two grouped queries, never one per event. */
async function withCounts(k: Knex, rows: EventRow[]): Promise<AdminEvent[]> {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const [rsvps, checked] = await Promise.all([
    k("rsvps").whereIn("event_id", ids).groupBy("event_id", "status")
      .select("event_id", "status").select(k.raw("sum(1+plus_ones) as n")),
    k("attendance").whereIn("event_id", ids).groupBy("event_id")
      .select("event_id").count<{event_id: number; n: string}[]>("* as n"),
  ]);
  const rsvpN = new Map<string, number>();
  for (const r of rsvps) rsvpN.set(`${r.event_id}:${r.status}`, Number(r.n));
  const checkedN = new Map(checked.map((c) => [c.event_id, Number(c.n)]));

  const awaitedOptions=(await import("../lib/event-options")).experienceOf;
  return rows.map((r): AdminEvent => {
    const going = rsvpN.get(`${r.id}:going`) ?? 0;
    return {
      revision:r.revision??0,endsAt:r.ends_at?iso(r.ends_at):null,cancelledAt:r.cancelled_at?iso(r.cancelled_at):null,experience:(awaitedOptions(r.experience)),countsVisible:true,
      id            : r.id,
      title         : r.title,
      kind          : r.kind as AdminEvent["kind"],
      theme         : r.theme as AdminEvent["theme"],
      startsAt      : iso(r.starts_at),
      rsvpClosesAt  : iso(r.rsvp_closes_at ?? r.starts_at),
      rsvpDeadlineCustom: r.rsvp_closes_at != null,
      place         : r.place,
      mapQuery      : r.map_query,
      distanceKm    : Number(r.distance_km),
      feeMnt        : Number(r.fee_mnt),
      capacity      : r.capacity,
      description   : r.description ?? "",
      coverUrl      : r.cover_url,
      sticker       : r.sticker,
      goingCount    : going,
      waitlistCount : rsvpN.get(`${r.id}:waitlist`) ?? 0,
      maybeCount    : rsvpN.get(`${r.id}:maybe`) ?? 0,
      seatsLeft     : r.capacity == null ? null
        : Math.max(0, r.capacity - going),
      isDemo        : !!r.is_demo,
      my            : null,
      checkinCode   : r.checkin_code,
      checkedCount  : checkedN.get(r.id) ?? 0,
      published     : !!r.published,
    };
  });
}

const EventInputSchema = z.object({
  endsAt:z.iso.datetime({offset:true}).nullable().optional(),
  experience:z.object({
    visibility:z.enum(["public","unlisted","members"]),guestList:z.enum(["members","attendees","hidden"]),showCounts:z.boolean(),showSelections:z.boolean(),
    distances:z.array(z.string().trim().min(1).max(100)).max(20),paces:z.array(z.string().trim().min(1).max(100)).max(20),questions:z.array(z.string().trim().min(1).max(200)).max(10),
    maxPlusOnes:z.number().int().min(0).max(5),approval:z.boolean(),waitlist:z.boolean(),allowMaybe:z.boolean(),feed:z.boolean(),photos:z.enum(["members","attendees","hidden"]),photosBefore:z.boolean(),reminders:z.array(z.number().int().min(1).max(168)).max(5),
    host:z.string().max(500),routeUrl:z.string().max(2000),agenda:z.string().max(5000),instructions:z.string().max(5000),faq:z.string().max(5000),sponsors:z.string().max(3000),recap:z.string().max(5000),
  }).optional(),
  id          : Id.optional(),
  title       : z.string().trim().min(1, "Гарчгаа бичнэ үү").max(200),
  kind        : z.enum(["weekly", "race", "social"]),
  theme       : z.enum(["dawn", "ember", "snow", "night"]),
  startsAt    : z.iso.datetime({offset: true}),
  rsvpClosesAt: z.iso.datetime({offset: true}).nullable().optional(),
  place       : z.string().trim().min(1, "Газраа бичнэ үү").max(300),
  mapQuery    : z.string().trim().max(300),
  distanceKm  : z.number().min(0).max(999),
  feeMnt      : z.number().int().min(0).max(100_000_000),
  capacity    : z.number().int().positive().max(100_000).nullable(),
  description : z.string().max(10_000),
  coverUrl    : z.string().trim().max(2000).nullable(),
  sticker     : z.string().trim().max(16),
  published   : z.boolean(),
}).refine(d=>!d.endsAt||Date.parse(d.endsAt)>Date.parse(d.startsAt),{path:["endsAt"],message:"Дуусах цаг эхлэх цагаас хойш байна."}).refine(d => !d.rsvpClosesAt || Date.parse(d.rsvpClosesAt) <= Date.parse(d.startsAt), {
  path: ["rsvpClosesAt"], message: "Бүртгэл хаах цаг нь арга хэмжээ эхлэхээс хойш байж болохгүй.",
});

export const adminEvents = createServerFn({method: "GET"})
  .handler(async (): Promise<AdminEvent[]> => {
    await staff();
    const k    = await knexOf();
    const rows = await k<EventRow>("events")
      .orderBy([{column: "starts_at", order: "desc"}, {column: "id", order: "desc"}]);
    return withCounts(k, rows);
  });

export const saveEvent = createServerFn({method: "POST"})
  .inputValidator(EventInputSchema)
  .handler(async ({data}): Promise<{id: number}> => {
    const actor=await staff();
    const k   = await knexOf();
    if(data.experience?.routeUrl)(await import("../lib/member-input")).safeImageUrl(data.experience.routeUrl);
    if(data.coverUrl?.startsWith("//"))throw new Error("Зургийн эрх хүрэхгүй.");
    if(data.coverUrl?.startsWith("/media/")){const id=data.coverUrl.slice(7);if(!/^[a-f0-9-]{36}$/i.test(id))throw new Error("Зургийн эрх хүрэхгүй.");const m=await k("club_media").where({id,purpose:"event"}).first();const old=data.id?await k("events").where({id:data.id}).first():null;if(!m||(m.user_id!==actor.id&&old?.cover_url!==data.coverUrl))throw new Error("Зургийн эрх хүрэхгүй.");}
    if(data.coverUrl&&!data.coverUrl.startsWith("/"))(await import("../lib/member-input")).safeImageUrl(data.coverUrl);
    const row = {
      ends_at:data.endsAt?new Date(data.endsAt):null,
      experience:JSON.stringify(data.experience??(await import("../lib/event-options")).defaultExperience),
      title       : data.title,
      kind        : data.kind,
      theme       : data.theme,
      starts_at   : new Date(data.startsAt),
      rsvp_closes_at: data.rsvpClosesAt ? new Date(data.rsvpClosesAt) : null,
      place       : data.place,
      map_query   : data.mapQuery || data.place,
      distance_km : Math.round(data.distanceKm * 100) / 100,
      fee_mnt     : data.feeMnt,
      capacity    : data.capacity,
      description : data.description,
      cover_url   : data.coverUrl || null,
      sticker     : data.sticker,
      published   : data.published,
    };
    return k.transaction(async trx=>{
      if(data.id){
        const previous=await trx("events").where({id:data.id}).forUpdate().first();if(!previous)throw new Error("Ийм гүйлт олдсонгүй.");
        const used=Number((await trx("rsvps").where({event_id:data.id,status:"going"}).select(trx.raw("coalesce(sum(1+plus_ones),0) as n")).first())?.n??0);
        if(data.capacity!=null&&data.capacity<used)throw new Error("Хүний хязгаар бүртгүүлсэн хүний тооноос бага байна.");
        await trx("events").where({id:data.id}).update({...row,revision:previous.revision+1});
        if(previous.published&&data.published&&(iso(previous.starts_at)!==iso(row.starts_at)||previous.place!==row.place||previous.experience?.routeUrl!==data.experience?.routeUrl))await(await import("./event-notifications")).broadcast(trx,data.id,"changed",`changed:${data.id}:${previous.revision+1}`);
        await(await import("./club")).promoteWaitlist(trx,{...previous,...row,experience:data.experience});
        await trx("event_audit").insert({event_id:data.id,actor_id:actor.id,action:"edit_event"});return{id:data.id};
      }
      const checkin_code=String((await import("node:crypto")).randomInt(10000)).padStart(4,"0");
      const [{id}]=await trx("events").insert({...row,checkin_code}).returning("id");await trx("event_audit").insert({event_id:id,actor_id:actor.id,action:"create_event"});return{id};
    });
  });

export const deleteEvent = createServerFn({method: "POST"})
  .inputValidator(z.object({id: Id}))
  .handler(async ({data}) => {
    await staff();
    const k = await knexOf();
    const e=await k("events").where({id:data.id}).first();
    if(e?.published)throw new Error("Нийтэлсэн арга хэмжээг цуцална уу. Архив хадгалагдана.");
    await k("events").where({id: data.id,published:false}).delete();
    return Ok;
  });

export const roster = createServerFn({method: "GET"})
  .inputValidator(z.object({eventId: Id}))
  .handler(async ({data}): Promise<{event: AdminEvent; rows: RosterRow[]}> => {
    await staff();
    const k   = await knexOf();
    const row = await k<EventRow>("events").where({id: data.eventId}).first();
    if (!row) throw new Error("Ийм гүйлт олдсонгүй.");
    const [[event], rsvps, att] = await Promise.all([
      withCounts(k, [row]),
      k("rsvps").join("users", "users.id", "rsvps.user_id")
        .where("rsvps.event_id", data.eventId)
        .select("users.id as user_id", "users.name", "users.club_no",
          "rsvps.status", "rsvps.updated_at", "rsvps.details", "rsvps.plus_ones") as Promise<{user_id: number;
          name: string; club_no: number | null; status: RsvpStatus;
          updated_at: Date | string;details:any;plus_ones:number}[]>,
      k("attendance").join("users", "users.id", "attendance.user_id")
        .where("attendance.event_id", data.eventId)
        .select("users.id as user_id", "users.name",
          "users.club_no", "attendance.checked_at") as Promise<{user_id: number; name: string;
          club_no: number | null;checked_at:Date|string}[]>,
    ]);
    const present = new Set(att.map((a) => a.user_id));
    const order: Record<RsvpStatus, number> =
      {going: 0, waitlist: 1, pending:2, maybe: 3, declined: 4};
    const listed = rsvps
      .filter((r) => r.status !== "declined" || present.has(r.user_id))
      .sort((a, b) => order[a.status] - order[b.status]
        || (a.status === "waitlist"
          ? new Date(a.updated_at).getTime() - new Date(b.updated_at).getTime()
          : a.name.localeCompare(b.name)));
    const withRsvp = new Set(rsvps.map((r) => r.user_id));
    const walkIns  = att.filter((a) => !withRsvp.has(a.user_id))
      .sort((a, b) => a.name.localeCompare(b.name));
    const rows: RosterRow[] = [
      ...listed.map((r) => ({
        details:{...r.details,plusOnes:r.plus_ones},checkedAt:att.find(a=>a.user_id===r.user_id)?.checked_at?iso(att.find(a=>a.user_id===r.user_id)!.checked_at):null,
        userId    : r.user_id,
        name      : r.name,
        clubId    : clubIdOf(r.club_no, r.user_id),
        status    : r.status,
        checkedIn : present.has(r.user_id),
      })),
      ...walkIns.map((a) => ({
        userId    : a.user_id,
        name      : a.name,
        clubId    : clubIdOf(a.club_no, a.user_id),
        status    : null,
        checkedIn : true,
      })),
    ];
    return {event, rows};
  });

export const setAttendance = createServerFn({method: "POST"})
  .inputValidator(z.object({eventId: Id, userId: Id, present: z.boolean()}))
  .handler(async ({data}) => {
    const me = await staff();
    const k  = await knexOf();
    await k.transaction(async trx=>{
      const e=await trx("events").where({id:data.eventId}).forUpdate().first();if(!e||!e.published||e.cancelled_at)throw new Error("Арга хэмжээ олдсонгүй");
      if(data.present){const [created]=await trx("attendance").insert({event_id:data.eventId,user_id:data.userId,checked_at:trx.fn.now(),by_user_id:me.id}).onConflict(["event_id","user_id"]).ignore().returning("id");if(!created)return;}
      else{const n=await trx("attendance").where({event_id:data.eventId,user_id:data.userId}).delete();if(!n)return;}
      await trx("event_audit").insert({event_id:data.eventId,actor_id:me.id,subject_id:data.userId,action:data.present?"check_in":"check_out"});
    });return Ok;
  });

export const findRunners = createServerFn({method: "GET"})
  .inputValidator(z.object({q: z.string().trim().max(100)}))
  .handler(async ({data}): Promise<{userId: number; name: string;
    clubId: string}[]> => {
    await staff();
    if (!data.q) return [];
    const k   = await knexOf();
    const num = /^(?:7k)?[\s-]*(\d{1,9})$/i.exec(data.q);
    const rows = await k("users")
      .where((w) => {
        w.whereILike("name", likeOf(data.q));
        if (num) w.orWhere("club_no", Number(num[1]));
      })
      .orderBy([{column: "is_demo"}, {column: "name"}])
      .limit(10)
      .select("id", "name", "club_no") as {id: number; name: string;
        club_no: number | null}[];
    return rows.map((r) => ({
      userId : r.id,
      name   : r.name,
      clubId : clubIdOf(r.club_no, r.id),
    }));
  });

// ── orders ────────────────────────────────────────────────────────────
const OrderStatusSchema =
  z.enum(["new", "confirmed", "ready", "picked_up", "cancelled"]);

export const adminOrders = createServerFn({method: "GET"})
  .inputValidator(z.object({status: OrderStatusSchema.optional()}))
  .handler(async ({data}): Promise<AdminOrder[]> => {
    await adminOnly();
    const k = await knexOf();
    const q = k("orders").join("users", "users.id", "orders.user_id")
      .select("orders.*", "users.name as customer_name",
        "users.email as customer_email", "users.club_no")
      .orderBy([{column: "orders.created_at", order: "desc"},
        {column: "orders.id", order: "desc"}])
      .limit(500);
    if (data.status) q.where("orders.status", data.status);
    const orders = await q as {id: number; code: string; status: string;
      total_mnt: number; phone: string; note: string | null;
      created_at: Date | string; user_id: number; customer_name: string;
      customer_email: string; club_no: number | null}[];
    if (!orders.length) return [];
    const items = await k("order_items")
      .whereIn("order_id", orders.map((o) => o.id)).orderBy("id") as
      {order_id: number; name: string; size: string | null; qty: number;
        price_mnt: number}[];
    return orders.map((o): AdminOrder => ({
      id            : o.id,
      code          : o.code,
      status        : o.status as OrderStatus,
      totalMnt      : Number(o.total_mnt),
      createdAt     : iso(o.created_at),
      phone         : o.phone,
      note          : o.note ?? "",
      items         : items.filter((i) => i.order_id === o.id)
        .map((i): OrderLine => ({
          name     : i.name,
          size     : i.size ?? "",
          qty      : Number(i.qty),
          priceMnt : Number(i.price_mnt),
        })),
      customerName  : o.customer_name,
      customerEmail : o.customer_email,
      clubId        : clubIdOf(o.club_no, o.user_id),
    }));
  });

export const setOrderStatus = createServerFn({method: "POST"})
  .inputValidator(z.object({id: Id, status: OrderStatusSchema}))
  .handler(async ({data}) => {
    await adminOnly();
    const k = await knexOf();
    const n = await k("orders").where({id: data.id})
      .update({status: data.status});
    if (!n) throw new Error("Ийм захиалга олдсонгүй.");
    return Ok;
  });

// ── products ──────────────────────────────────────────────────────────
export const adminProducts = createServerFn({method: "GET"})
  .handler(async (): Promise<AdminProduct[]> => {
    await adminOnly();
    const k    = await knexOf();
    const rows = await k("products")
      .orderBy([{column: "sort"}, {column: "id"}]) as {id: number;
        name: string; description: string | null; price_mnt: number;
        image_url: string | null; sizes: unknown; in_stock: boolean;
        published: boolean; sort: number; is_demo: boolean}[];
    return rows.map((r) => ({
      id          : r.id,
      name        : r.name,
      description : r.description ?? "",
      priceMnt    : Number(r.price_mnt),
      imageUrl    : r.image_url,
      sizes       : sizesOf(r.sizes),
      inStock     : !!r.in_stock,
      isDemo      : !!r.is_demo,
      published   : !!r.published,
      sort        : Number(r.sort),
    }));
  });

export const saveProduct = createServerFn({method: "POST"})
  .inputValidator(z.object({
    id          : Id.optional(),
    name        : z.string().trim().min(1, "Барааны нэрээ бичнэ үү").max(200),
    description : z.string().max(5000),
    priceMnt    : z.number().int().min(0).max(100_000_000),
    imageUrl    : z.string().trim().max(2000).nullable(),
    sizes       : z.array(z.string().trim().min(1).max(40)).max(20),
    inStock     : z.boolean(),
    published   : z.boolean(),
    sort        : z.number().int().min(-100_000).max(100_000),
  }))
  .handler(async ({data}): Promise<{id: number}> => {
    await adminOnly();
    const k   = await knexOf();
    const row = {
      name        : data.name,
      description : data.description,
      price_mnt   : data.priceMnt,
      image_url   : data.imageUrl || null,
      // jsonb: a JS array would go out as a pg array literal.
      sizes       : JSON.stringify([...new Set(data.sizes)]),
      in_stock    : data.inStock,
      published   : data.published,
      sort        : data.sort,
    };
    if (data.id) {
      const n = await k("products").where({id: data.id}).update(row);
      if (!n) throw new Error("Ийм бараа олдсонгүй.");
      return {id: data.id};
    }
    const [{id}] = await k("products").insert(row).returning("id");
    return {id};
  });

// ── race calendar ─────────────────────────────────────────────────────
export const adminRaces = createServerFn({method: "GET"})
  .inputValidator(z.object({year: z.number().int().min(2000).max(2100)}))
  .handler(async ({data}): Promise<RaceItem[]> => {
    await (await import("./race-mfa")).requireRaceAdmin();
    const k    = await knexOf();
    const rows = await k("races")
      .where("date", ">=", `${data.year}-01-01`)
      .where("date", "<=", `${data.year}-12-31`)
      .orderBy([{column: "date"}, {column: "id"}]) as {id: number;
        title: string; date: string; date_approx: boolean; place: string;
        distances: string; organizer: string; url: string | null;
        is_7k: boolean; event_id: number | null; is_demo: boolean}[];
    return rows.map((r) => ({
      id         : r.id,
      title      : r.title,
      date       : r.date,
      dateApprox : !!r.date_approx,
      place      : r.place,
      distances  : r.distances,
      organizer  : r.organizer,
      url        : r.url,
      is7k       : !!r.is_7k,
      eventId    : r.event_id,
      isDemo     : !!r.is_demo,
    }));
  });

export const saveRace = createServerFn({method: "POST"})
  .inputValidator(z.object({
    id         : Id.optional(),
    title      : z.string().trim().min(1, "Уралдааны нэрээ бичнэ үү").max(200),
    date       : z.iso.date(),
    dateApprox : z.boolean(),
    place      : z.string().trim().max(300),
    distances  : z.string().trim().max(200),
    organizer  : z.string().trim().max(200),
    url        : z.url({protocol: /^https?$/}).max(2000).nullable()
      .or(z.literal("").transform(() => null)),
    is7k       : z.boolean(),
    eventId    : Id.nullable(),
  }))
  .handler(async ({data}): Promise<{id: number}> => {
    const actor = await (await import("./race-mfa")).requireRaceAdmin();
    const k = await knexOf();
    if(data.id){const current=await k("races").where({id:data.id}).first("source_id","owner_id");if(current?.source_id||current?.owner_id)throw new Error("Энэ уралдааныг /races/admin хэсгээс удирдана.");}
    if (data.eventId
      && !(await k("events").where({id: data.eventId}).first("id")))
      throw new Error("Холбох гүйлт олдсонгүй.");
    const row = {
      title       : data.title,
      // the month is all that is known: day 01
      date        : data.dateApprox ? data.date.slice(0, 8) + "01" : data.date,
      date_approx : data.dateApprox,
      place       : data.place,
      distances   : data.distances,
      distance_options: JSON.stringify(data.distances.split(/\s*·\s*/).filter(Boolean)),
      organizer   : data.organizer,
      url         : data.url,
      is_7k       : data.is7k,
      event_id    : data.eventId,
    };
    if (data.id) {
      return k.transaction(async trx=>{const n=await trx("races").where({id:data.id}).update(row);if(!n)throw new Error("Ийм уралдаан олдсонгүй.");await (await import("./race-store")).audit(trx,actor.id,"legacy_admin_edited",String(data.id));return {id:data.id!};});
    }
    return k.transaction(async trx=>{const [{id}]=await trx("races").insert(row).returning("id");await (await import("./race-store")).audit(trx,actor.id,"legacy_admin_published",String(id));return {id};});
  });

export const deleteRace = createServerFn({method: "POST"})
  .inputValidator(z.object({id: Id}))
  .handler(async ({data}) => {
    const actor = await (await import("./race-mfa")).requireRaceAdmin();
    const k = await knexOf();
    await k.transaction(async trx=>{const old=await trx("races").where({id:data.id}).forUpdate().first();if(old){await (await import("./race-store")).audit(trx,actor.id,"legacy_admin_deleted",String(data.id),{previous:(await import("./race-store")).toPublicRace(old)});await trx("races").where({id:data.id}).delete();}});
    return Ok;
  });

// ── people ────────────────────────────────────────────────────────────
export const adminUsers = createServerFn({method: "GET"})
  .inputValidator(z.object({q: z.string().trim().max(100).optional()}))
  .handler(async ({data}): Promise<AdminUser[]> => {
    await adminOnly();
    const k = await knexOf();
    const q = k("users")
      .select("id", "name", "email", "club_no", "role", "created_at",
        "is_demo")
      .orderBy([{column: "is_demo"}, {column: "created_at", order: "desc"},
        {column: "id", order: "desc"}])
      .limit(200);
    if (data.q) {
      const like = likeOf(data.q);
      const num  = /^(?:7k)?[\s-]*(\d{1,9})$/i.exec(data.q);
      q.where((w) => {
        w.whereILike("name", like).orWhereILike("email", like);
        if (num) w.orWhere("club_no", Number(num[1]));
      });
    }
    const rows = await q as {id: number; name: string; email: string;
      club_no: number | null; role: Role; created_at: Date | string;
      is_demo: boolean}[];
    return rows.map((r) => ({
      id        : r.id,
      name      : r.name,
      email     : r.email,
      clubId    : clubIdOf(r.club_no, r.id),
      role      : r.role,
      createdAt : iso(r.created_at),
      isDemo    : !!r.is_demo,
    }));
  });

export const setUserRole = createServerFn({method: "POST"})
  .inputValidator(z.object({
    userId : Id,
    role   : z.enum(["admin", "organizer", "user"]),
  }))
  .handler(async ({data}) => {
    const me = await adminOnly();
    if (data.userId === me.id)
      throw new Error("Өөрийнхөө эрхийг өөрчлөх боломжгүй.");
    const k = await knexOf();
    await k.transaction(async (trx) => {
      const target = await trx("users").where({id: data.userId}).forUpdate()
        .first("id", "role") as {id: number; role: Role} | undefined;
      if (!target) throw new Error("Ийм хэрэглэгч олдсонгүй.");
      if (target.role === "admin" && data.role !== "admin") {
        const [{n}] = await trx("users").where({role: "admin"})
          .count<{n: string}[]>("* as n");
        if (Number(n) <= 1)
          throw new Error("Сүүлийн админы эрхийг хасах боломжгүй.");
      }
      await trx("users").where({id: data.userId}).update({role: data.role});
    });
    return Ok;
  });

// ── sample data ───────────────────────────────────────────────────────
/** Deletes every sample row. The app_meta marker stays, so the sample
 *  data never comes back. */
export const clearDemo = createServerFn({method: "POST"})
  .handler(async () => {
    await adminOnly();
    const k = await knexOf();
    await k.transaction(async (trx) => {
      const demoUsers    = () => trx("users").where({is_demo: true}).select("id");
      const demoEvents   = () => trx("events").where({is_demo: true}).select("id");
      const demoProducts = () => trx("products").where({is_demo: true})
        .select("id");

      // orders of sample runners (orders.user_id does not cascade)
      const demoOrders = () => trx("orders").whereIn("user_id", demoUsers())
        .select("id");
      await trx("order_items").whereIn("order_id", demoOrders()).delete();
      await trx("orders").whereIn("user_id", demoUsers()).delete();
      // real orders keep their lines; the product link goes
      await trx("order_items").whereIn("product_id", demoProducts())
        .update({product_id: null});

      // what sample runners did
      await trx("attendance").whereIn("by_user_id", demoUsers())
        .update({by_user_id: null});
      for (const t of ["event_reactions", "event_comments", "attendance",
        "rsvps", "challenge_members", "sessions"])
        await trx(t).whereIn("user_id", demoUsers()).delete();

      // sample races, then sample events (a real race only loses its link)
      await trx("races").where({is_demo: true}).delete();
      await trx("races").whereIn("event_id", demoEvents())
        .update({event_id: null});
      for (const t of ["event_reactions", "event_comments", "attendance",
        "rsvps"])
        await trx(t).whereIn("event_id", demoEvents()).delete();
      await trx("events").where({is_demo: true}).delete();

      await trx("challenge_members").whereIn("challenge_id",
        trx("challenges").where({is_demo: true}).select("id")).delete();
      await trx("challenges").where({is_demo: true}).delete();
      await trx("products").where({is_demo: true}).delete();
      await trx("users").where({is_demo: true}).delete();
    });
    return Ok;
  });
