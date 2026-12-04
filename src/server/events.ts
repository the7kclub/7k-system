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

const REACTIONS = ["\ud83d\udd25", "\ud83e\udd76", "\u2615", "\ud83d\udc5f", "\ud83d\ude4c"] as const;  // = club.REACTIONS

const Id = z.number().int().positive();

export const listEvents = createServerFn({method: "GET"})
  .handler(async (): Promise<EventItem[]> => {
    const {db}   = await import("./db");
    const club   = await import("./club");
    const user   = await (await import("./session")).currentUser();
    const rows = await db()<EventRow>("events")
      .where({published: true}).whereRaw("coalesce(experience->>'visibility','public') != 'unlisted'").modify(q=>{if(!user)q.whereRaw("coalesce(experience->>'visibility','public') != 'members'");})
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
    const rows = await (await import("./event-public")).publishedEvents(db(),!!user);
    return club.eventItems(db(), rows, user?.id ?? null);
  });

export const getEvent = createServerFn({method: "GET"})
  .inputValidator(z.object({id: Id, before:Id.optional()}))
  .handler(async ({data}): Promise<EventDetail> => {
    const {db} = await import("./db");
    const club = await import("./club");
    const user = await (await import("./session")).currentUser();
    const access=await import("./event-access");
    const row=await access.accessEvent(db(),data.id,user);
    const staff=access.isStaff(user),options=(await import("../lib/event-options")).experienceOf(row.experience);
    const joined=await access.attendee(db(),row.id,user?.id);
    const guestListVisible=staff||!!user&&(options.guestList==="members"||(options.guestList==="attendees"&&joined));
    const [item] = await club.eventItems(db(), [row], user?.id ?? null);

    const order: Record<string, number> = {going: 0, maybe: 1, waitlist: 2};
    const guests: EventGuest[] = !guestListVisible?[]:(await db()("rsvps as r")
      .join("users as u", "u.id", "r.user_id")
      .leftJoin("member_details as md","md.user_id","u.id").leftJoin("club_media as ma","ma.id","md.avatar_media_id")
      .leftJoin("attendance as a", function () {
        this.on("a.event_id", "r.event_id").andOn("a.user_id", "r.user_id");
      })
      .where("r.event_id", row.id)
      .whereIn("r.status", ["going", "maybe", "waitlist"])
      .orderBy([{column: "r.updated_at"}, {column: "r.id"}])
      .select("u.name", "u.club_no", "u.is_demo", "r.status",
        "ma.id as avatar_asset", "ma.external_url as avatar_external", "ma.storage_path as avatar_storage", "a.id as attended", "r.details", "r.plus_ones"))
      .sort((a, b) => order[a.status] - order[b.status])
      .map((g) => ({
        avatarUrl : user ? g.avatar_external || (g.avatar_storage ? `/media/${g.avatar_asset}` : null) : null,
        ...(options.showSelections||staff?{distance:g.details?.distance,pace:g.details?.pace,plusOnes:g.plus_ones}:{}),
        name      : g.name,
        clubId    : club.clubIdOf(g.club_no),
        status    : g.status as RsvpStatus,
        checkedIn : g.attended != null,
        isDemo    : !!g.is_demo,
      }));

    const feed=await (await import("./event-feed-store")).readFeed(db(),row.id,user,data.before);

    return {
      ...item,isDraft:!row.published,
      guests,
      comments:feed.comments, announcements:feed.announcements,hasMoreComments:feed.hasMore,
      guestListVisible,canPost:staff||(!!user&&joined&&options.feed&&!row.cancelled_at),
      reactions   : options.feed&&user ? await club.reactionsOf(db(), row.id, user.id) : [],
      checkinOpen : row.published&&!row.cancelled_at&&club.checkinOpen(row.starts_at),
    };
  });

export const rsvp = createServerFn({method: "POST"})
  .inputValidator(z.object({
    eventId : Id,
    status  : z.enum(["going", "maybe", "declined"]),
    details:z.object({distance:z.string().max(100).optional(),pace:z.string().max(100).optional(),plusOnes:z.number().int().min(0).max(5).optional(),answers:z.record(z.string().max(200),z.string().max(1000)).optional(),firstTime:z.boolean().optional(),notify:z.boolean().optional()}).optional(),
  }))
  .handler(async ({data}): Promise<EventItem> => {
    const user = await (await import("./session")).requireUser();
    const {db} = await import("./db");
    const club = await import("./club");
    return (await import("./event-rsvp")).respond(db(), user.id, data.eventId, data.status,data.details);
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
    return db().transaction(async trx=>{
      const event=await trx<EventRow>("events").where({id:data.eventId}).forUpdate().first();
      if(!event||!event.published||event.cancelled_at)throw new Error("Эвент олдсонгүй");
      if(!club.checkinOpen(event.starts_at))throw new Error("Ирц эвент эхлэхээс 1 цагийн өмнөөс 4 цагийн дараа хүртэл бүртгэгдэнэ");
      await trx.raw("select pg_advisory_xact_lock(?, ?)",[713,user.id]);
      const recent=Number((await trx("event_audit").where({actor_id:user.id,action:"checkin_attempt"}).where("created_at",">",new Date(Date.now()-60000)).count("* as n").first())?.n??0);
      if(recent>=5)return {error:"Түр хүлээгээд дахин оролдоно уу."} as const;
      await trx("event_audit").insert({event_id:event.id,actor_id:user.id,action:"checkin_attempt"});
      if(data.code!==event.checkin_code)return{error:"Код буруу байна"} as const;
      const r=await trx("rsvps").where({event_id:event.id,user_id:user.id,status:"going"}).first();if(!r)return{error:"Баталгаажсан бүртгэл шаардлагатай."} as const;
      const [created]=await trx("attendance").insert({event_id:event.id,user_id:user.id,checked_at:trx.fn.now(),by_user_id:user.id}).onConflict(["event_id","user_id"]).ignore().returning("id");
      if(created)await trx("event_audit").insert({event_id:event.id,actor_id:user.id,subject_id:user.id,action:"self_check_in"});
      return {item:await club.eventItem(trx,event.id,user.id)} as const;
    }).then(result=>{if(result.error)throw new Error(result.error);return result.item!;});
  });

export const addComment = createServerFn({method: "POST"})
  .inputValidator(z.object({
    eventId : Id,
    body    : z.string().trim().min(1, "Сэтгэгдлээ бичнэ үү").max(1000),
  }))
  .handler(async ({data}): Promise<EventComment> => {
    const user = await (await import("./session")).requireUser();
    return (await import("./event-feed-store")).postComment((await import("./db")).db(),user,data.eventId,data.body,false);

  });

export const toggleReaction = createServerFn({method: "POST"})
  .inputValidator(z.object({eventId: Id, emoji: z.enum(REACTIONS)}))
  .handler(async ({data}): Promise<EventReaction[]> => {
    const user = await (await import("./session")).requireUser();
    const {db} = await import("./db");
    await (await import("./event-feed-store")).requirePosting(db(),data.eventId,user);
    const key = {event_id: data.eventId, user_id: user.id, emoji: data.emoji};
    const removed = await db()("event_reactions").where(key).delete();
    if (!removed)
      await db()("event_reactions").insert(key).onConflict().ignore();
    return (await import("./club")).reactionsOf(db(), data.eventId, user.id);
  });
