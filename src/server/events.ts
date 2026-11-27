import {z}              from "zod";
import {createServerFn} from "@tanstack/react-start";
import type {EventRow} from "./club";
import type {
  EventComment, EventDetail, EventGuest, EventItem, EventReaction, RsvpStatus,
} from "./types";

// The club's runs: the list, the invite, rsvps with a waitlist, check-in at
// the finish table, comments and reactions.
//
// ⛔ This file is loaded by the browser too — only the handlers are cut
// out of it. Everything server-side is imported INSIDE a handler.

const REACTIONS = ["🔥", "🥶", "☕", "👟", "🙌"] as const;  // = club.REACTIONS

const Id = z.number().int().positive();

export const listEvents = createServerFn({method: "GET"})
  .handler(async (): Promise<EventItem[]> => {
    const {db}   = await import("./db");
    const club   = await import("./club");
    const user   = await (await import("./session")).currentUser();
    const rows = await db()<EventRow>("events")
      .where({published: true})
      .where("starts_at", ">", new Date(Date.now() - club.CHECKIN_AFTER_MS))
      .orderBy([{column: "starts_at"}, {column: "id"}]);
    return club.eventItems(db(), rows, user?.id ?? null);
  });

/** The public archive also feeds the calendar; drafts never leave the staff view. */
export const listPublicEvents = createServerFn({method: "GET"})
  .handler(async (): Promise<EventItem[]> => {
    const {db} = await import("./db");
    const club = await import("./club");
    const user = await (await import("./session")).currentUser();
    const rows = await (await import("./event-public")).publishedEvents(db());
    return club.eventItems(db(), rows, user?.id ?? null);
  });

export const getEvent = createServerFn({method: "GET"})
  .inputValidator(z.object({id: Id}))
  .handler(async ({data}): Promise<EventDetail> => {
    const {db} = await import("./db");
    const club = await import("./club");
    const user = await (await import("./session")).currentUser();
    const row = await db()<EventRow>("events")
      .where({id: data.id}).first();
    const staff = user?.role === "admin" || user?.role === "organizer";
    if (!row || (!row.published && !staff))
      throw new Error("Арга хэмжээ олдсонгүй");
    const [item] = await club.eventItems(db(), [row], user?.id ?? null);

    const order: Record<string, number> = {going: 0, maybe: 1, waitlist: 2};
    const guests: EventGuest[] = (await db()("rsvps as r")
      .join("users as u", "u.id", "r.user_id")
      .leftJoin("member_details as md","md.user_id","u.id").leftJoin("club_media as ma","ma.id","md.avatar_media_id")
      .leftJoin("attendance as a", function () {
        this.on("a.event_id", "r.event_id").andOn("a.user_id", "r.user_id");
      })
      .where("r.event_id", row.id)
      .whereIn("r.status", ["going", "maybe", "waitlist"])
      .orderBy([{column: "r.updated_at"}, {column: "r.id"}])
      .select("u.name", "u.club_no", "u.is_demo", "r.status",
        "ma.id as avatar_asset", "ma.external_url as avatar_external", "ma.storage_path as avatar_storage", "a.id as attended"))
      .sort((a, b) => order[a.status] - order[b.status])
      .map((g) => ({
        avatarUrl : user ? g.avatar_external || (g.avatar_storage ? `/media/${g.avatar_asset}` : null) : null,
        name      : g.name,
        clubId    : club.clubIdOf(g.club_no),
        status    : g.status as RsvpStatus,
        checkedIn : g.attended != null,
        isDemo    : !!g.is_demo,
      }));

    const comments: EventComment[] = (await db()("event_comments as c")
      .join("users as u", "u.id", "c.user_id")
      .leftJoin("member_details as md","md.user_id","u.id").leftJoin("club_media as ma","ma.id","md.avatar_media_id")
      .where("c.event_id", row.id)
      .orderBy([{column: "c.created_at", order: "desc"},
        {column: "c.id", order: "desc"}])
      .limit(200)
      .select("c.id", "c.body", "c.created_at", "u.name", "u.club_no",
        "u.is_demo", "ma.id as avatar_asset", "ma.external_url as avatar_external", "ma.storage_path as avatar_storage"))
      .map((c) => ({...toComment(c, club.clubIdOf, club.iso),avatarUrl:user ? c.avatar_external || (c.avatar_storage ? `/media/${c.avatar_asset}` : null) : null}));

    return {
      ...item,
      guests,
      comments,
      reactions   : await club.reactionsOf(db(), row.id, user?.id ?? null),
      checkinOpen : club.checkinOpen(row.starts_at),
    };
  });

export const rsvp = createServerFn({method: "POST"})
  .inputValidator(z.object({
    eventId : Id,
    status  : z.enum(["going", "maybe", "declined"]),
  }))
  .handler(async ({data}): Promise<EventItem> => {
    const user = await (await import("./session")).requireUser();
    const {db} = await import("./db");
    const club = await import("./club");
    return (await import("./event-rsvp")).respond(db(), user.id, data.eventId, data.status);
  });

export const cancelRsvp = createServerFn({method: "POST"})
  .inputValidator(z.object({eventId: Id}))
  .handler(async ({data}): Promise<EventItem> => {
    const user = await (await import("./session")).requireUser();
    const {db} = await import("./db");
    return (await import("./event-rsvp")).withdraw(db(), user.id, data.eventId);
  });

export const checkIn = createServerFn({method: "POST"})
  .inputValidator(z.object({
    eventId : Id,
    code    : z.string().trim().min(1).max(10),
  }))
  .handler(async ({data}): Promise<EventItem> => {
    const user = await (await import("./session")).requireUser();
    const {db} = await import("./db");
    const club = await import("./club");
    const event = await db()<EventRow>("events")
      .where({id: data.eventId}).first();
    if (!event || !event.published) throw new Error("Арга хэмжээ олдсонгүй");
    if (!club.checkinOpen(event.starts_at))
      throw new Error("Ирц гүйлт эхлэхээс 1 цагийн өмнөөс 4 цагийн дараа "
        + "хүртэл бүртгэгдэнэ");
    if (data.code !== event.checkin_code) throw new Error("Код буруу байна");
    await db()("attendance").insert({event_id: event.id, user_id: user.id,
      checked_at: db().fn.now(), by_user_id: null})
      .onConflict(["event_id", "user_id"]).ignore();
    return club.eventItem(db(), event.id, user.id);
  });

export const addComment = createServerFn({method: "POST"})
  .inputValidator(z.object({
    eventId : Id,
    body    : z.string().trim().min(1, "Сэтгэгдлээ бичнэ үү").max(1000),
  }))
  .handler(async ({data}): Promise<EventComment> => {
    const user = await (await import("./session")).requireUser();
    const {db} = await import("./db");
    const club = await import("./club");
    const event = await db()("events").where({id: data.eventId})
      .first("id", "published");
    if (!event || !event.published) throw new Error("Арга хэмжээ олдсонгүй");
    const [row] = await db()("event_comments")
      .insert({event_id: event.id, user_id: user.id, body: data.body})
      .returning(["id", "body", "created_at"]);
    const me = await db()("users").where({id: user.id})
      .first("name", "club_no", "is_demo");
    return toComment({...row, ...me}, club.clubIdOf, club.iso);
  });

export const toggleReaction = createServerFn({method: "POST"})
  .inputValidator(z.object({eventId: Id, emoji: z.enum(REACTIONS)}))
  .handler(async ({data}): Promise<EventReaction[]> => {
    const user = await (await import("./session")).requireUser();
    const {db} = await import("./db");
    const event = await db()("events").where({id: data.eventId})
      .first("id", "published");
    if (!event || !event.published) throw new Error("Арга хэмжээ олдсонгүй");
    const key = {event_id: event.id, user_id: user.id, emoji: data.emoji};
    const removed = await db()("event_reactions").where(key).delete();
    if (!removed)
      await db()("event_reactions").insert(key).onConflict().ignore();
    return (await import("./club")).reactionsOf(db(), event.id, user.id);
  });

// ── helpers (run on the server only, called from the handlers) ────────
function toComment(
  c       : {id: number; body: string; created_at: Date | string;
             name: string; club_no: number; is_demo: boolean},
  clubIdOf: (n: number) => string,
  iso     : (d: Date | string) => string,
): EventComment {
  return {
    id        : c.id,
    name      : c.name,
    clubId    : clubIdOf(c.club_no),
    body      : c.body,
    createdAt : iso(c.created_at),
    isDemo    : !!c.is_demo,
  };
}
