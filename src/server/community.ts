import {z}              from "zod";
import {createServerFn} from "@tanstack/react-start";
import type {Challenge, LeaderRow} from "./types";

// The club together: challenges to join and the leaderboard of kilometres.
//
// ⛔ This file is loaded by the browser too — only the handlers are cut
// out of it. Everything server-side is imported INSIDE a handler.

const Id = z.number().int().positive();

export const listChallenges = createServerFn({method: "GET"})
  .handler(async (): Promise<Challenge[]> => {
    const {db} = await import("./db");
    const club = await import("./club");
    const user = await (await import("./session")).currentUser();
    const rows = await db()("challenges").where({published: true})
      .orderBy([{column: "starts_on"}, {column: "id"}]);
    return club.challenges(db(), rows, user?.id ?? null);
  });

export const joinChallenge = createServerFn({method: "POST"})
  .inputValidator(z.object({id: Id}))
  .handler(async ({data}): Promise<Challenge> => {
    const user = await (await import("./session")).requireUser();
    const {db} = await import("./db");
    const club = await import("./club");
    const row = await db()("challenges")
      .where({id: data.id, published: true}).first();
    if (!row) throw new Error("Сорилт олдсонгүй");
    if (row.ends_on < club.ubDay()) throw new Error("Сорилт дууссан байна");
    await db()("challenge_members")
      .insert({challenge_id: row.id, user_id: user.id})
      .onConflict(["challenge_id", "user_id"]).ignore();
    return (await club.challenges(db(), [row], user.id))[0];
  });

export const leaveChallenge = createServerFn({method: "POST"})
  .inputValidator(z.object({id: Id}))
  .handler(async ({data}): Promise<Challenge> => {
    const user = await (await import("./session")).requireUser();
    const {db} = await import("./db");
    const club = await import("./club");
    const row = await db()("challenges")
      .where({id: data.id, published: true}).first();
    if (!row) throw new Error("Сорилт олдсонгүй");
    await db()("challenge_members")
      .where({challenge_id: row.id, user_id: user.id}).delete();
    return (await club.challenges(db(), [row], user.id))[0];
  });

/** Kilometres of attended runs: this Ulaanbaatar month or all time. */
export const leaderboard = createServerFn({method: "GET"})
  .inputValidator(z.object({period: z.enum(["month", "all"])}))
  .handler(async ({data}): Promise<LeaderRow[]> => {
    const {db} = await import("./db");
    const club = await import("./club");
    const user = await (await import("./session")).currentUser();
    const q = db()("attendance as a")
      .join("events as e", "e.id", "a.event_id")
      .join("users as u", "u.id", "a.user_id")
      .leftJoin("member_details as md","md.user_id","u.id").leftJoin("club_media as ma","ma.id","md.avatar_media_id")
      .where("e.published",true).whereRaw("coalesce(e.experience->>'visibility','public') = 'public'").whereRaw("coalesce(e.experience->>'guestList','members') = 'members'").whereRaw("coalesce((e.experience->>'showCounts')::boolean,true)")
      .groupBy("u.id", "u.name", "u.club_no", "u.is_demo", "ma.id")
      .select("u.id", "u.name", "u.club_no", "u.is_demo", "ma.id as avatar_asset", "ma.external_url as avatar_external", "ma.storage_path as avatar_storage",
        db().raw("sum(e.distance_km) as km"),
        db().raw("count(*) as n"))
      .orderBy([{column: "km", order: "desc"}, {column: "n", order: "desc"},
        {column: "u.club_no"}])
      .limit(20);
    if (data.period === "month") {
      const {from, to} = club.ubMonth();
      q.where("e.starts_at", ">=", from).where("e.starts_at", "<", to);
    }
    const rows: {id: number; name: string; club_no: number; is_demo: boolean; avatar_asset:string|null;avatar_external:string|null;avatar_storage:string|null;
      km: string; n: string}[] = await q;
    return rows.map((r, i) => ({
      avatarUrl  : user ? r.avatar_external || (r.avatar_storage ? `/media/${r.avatar_asset}` : null) : null,
      rank       : i + 1,
      name       : r.name,
      clubId     : club.clubIdOf(r.club_no),
      km         : Number(r.km),
      attendance : Number(r.n),
      isMe       : r.id === user?.id,
      isDemo     : !!r.is_demo,
    }));
  });
