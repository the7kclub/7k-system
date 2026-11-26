import {z}                   from "zod";
import {createServerFn}      from "@tanstack/react-start";
import type {Profile, User}  from "./types";
import type {ProfileUser}    from "./club";

// A runner's page: weeks, streaks, achievements, history.
//
// ⛔ This file is loaded by the browser too — only the handlers are cut
// out of it. Everything server-side is imported INSIDE a handler.

const COLUMNS = ["id", "name", "role", "club_no", "is_demo", "created_at"] as const;

export const myProfile = createServerFn({method: "GET"})
  .handler(async (): Promise<Profile> => {
    const user = await (await import("./session")).requireUser();
    const {db} = await import("./db");
    const club = await import("./club");
    const row = await db()<ProfileUser>("users").where({id: user.id})
      .first(...COLUMNS);
    if (!row) throw new Error("Нэвтрэх шаардлагатай");
    return club.buildProfile(db(), row, user.id);
  });

/** The sample runner «Номин Б.» (7K-0427) — what a profile looks like
 *  after half a year of Saturdays. Public. */
export const sampleProfile = createServerFn({method: "GET"})
  .handler(async (): Promise<Profile> => {
    const {db} = await import("./db");
    const club = await import("./club");
    const viewer = await (await import("./session")).currentUser();
    const row = await db()<ProfileUser>("users")
      .where({club_no: 427, is_demo: true}).first(...COLUMNS);
    if (!row) throw new Error("Жишээ гүйгчийн хуудас устгагдсан байна");
    return club.buildProfile(db(), row, viewer?.id ?? null);
  });

export const updateName = createServerFn({method: "POST"})
  .inputValidator(z.object({
    name: z.string().trim().min(1, "Нэрээ бичнэ үү").max(200),
  }))
  .handler(async ({data}): Promise<User> => {
    const s    = await import("./session");
    const user = await s.requireUser();
    const {db} = await import("./db");
    const [row] = await db()<import("./session").UserRow>("users")
      .where({id: user.id}).update({name: data.name}).returning("*");
    return s.shown(row);
  });
