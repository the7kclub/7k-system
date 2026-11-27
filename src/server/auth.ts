import {z}              from "zod";
import {createServerFn} from "@tanstack/react-start";
import type {User}      from "./types";
import type {UserRow}   from "./session";

// Signing in is the app's own: users and sessions live in its database.
//
// ⛔ This file is loaded by the browser too — only the handlers are cut
// out of it. Everything server-side is imported INSIDE a handler.
const Credentials = z.object({
  email    : z.string().trim().toLowerCase().email().max(320),
  password : z.string().min(1).max(1000),
  remember : z.boolean().default(true),
});

export const me = createServerFn({method: "GET"})
  .handler(async (): Promise<User | null> =>
    (await import("./session")).currentUser());

export const login = createServerFn({method: "POST"})
  .inputValidator(Credentials.extend({linkGoogle:z.boolean().optional(),linkApple:z.boolean().optional()}))
  .handler(async ({data}): Promise<User> => {
    if(data.linkGoogle&&data.linkApple)throw new Error("Нэг бүртгэлээр үргэлжлүүлнэ үү.");
    const {db}            = await import("./db");
    const {checkPassword} = await import("./password");
    const s               = await import("./session");
    const row = await db()<UserRow>("users").where({email: data.email})
      .first();
    if (!row || !(await checkPassword(data.password, row.password_hash)))
      throw new Error("Имэйл эсвэл нууц үг буруу");
    if(data.linkGoogle){
      await db().transaction(async trx=>{await (await import("./google-service")).attachPending(trx,row.id);});
      (await import("./google-service")).clearSignupCookie();
    } else await (await import("./google-service")).discardSignup();
    if(data.linkApple){
      await db().transaction(async trx=>{await (await import("./apple-service")).attachPending(trx,row.id);});
      (await import("./apple-service")).clearSignupCookie();
    } else await (await import("./apple-service")).discardSignup();
    await (await import("./strava-service")).discardSignup();
    await s.startSession(row.id, data.remember);
    return s.shown(row);
  });

export const register = createServerFn({method: "POST"})
  .inputValidator(Credentials.extend({
    name     : z.string().trim().min(1, "Нэрээ бичнэ үү").max(200),
    password : z.string().min(8, "Нууц үг 8-аас дээш тэмдэгт").max(1000),
    linkStrava: z.boolean().optional(),
    linkGoogle: z.boolean().optional(),
    linkApple: z.boolean().optional(),
  }))
  .handler(async ({data}): Promise<User> => {
    if([data.linkGoogle,data.linkApple,data.linkStrava].filter(Boolean).length>1)throw new Error("Нэг бүртгэлээр үргэлжлүүлнэ үү.");
    const {db}           = await import("./db");
    const {hashPassword} = await import("./password");
    const s              = await import("./session");
    const taken = await db()("users").where({email: data.email}).first("id");
    if (taken) throw new Error("Энэ имэйлээр бүртгэл байна");
    // The first real account of a new app runs it: sample runners and the
    // preview's own QA account do not count.
    const qa = process.env.QA_EMAIL?.trim().toLowerCase() ?? "";
    const {nextClubNo}   = await import("./club");
    const passwordHash   = await hashPassword(data.password);
    const row = await db().transaction(async (trx) => {
      // nextClubNo serializes account creation, including the first-admin decision.
      const clubNo = await nextClubNo(trx);
      const [{n}] = await trx("users").where({role: "admin", is_demo: false})
        .whereNot({email: qa}).count<{n: string}[]>("* as n");
      const [created] = await trx<UserRow>("users").insert({
        email         : data.email,
        name          : data.name,
        role          : Number(n) === 0 ? "admin" : "user",
        password_hash : passwordHash,
        club_no       : clubNo,
      }).onConflict("email").ignore().returning("*");
      if (created && data.linkStrava)
        await (await import("./strava-service")).attachPending(trx, created.id);
      if(created&&data.linkGoogle)await (await import("./google-service")).attachPending(trx,created.id);
      if(created&&data.linkApple)await (await import("./apple-service")).attachPending(trx,created.id);
      return created;
    });
    if (!row) throw new Error("Энэ имэйлээр бүртгэл байна");
    if (data.linkStrava) (await import("./strava-service")).clearSignupCookie();
    if(data.linkGoogle)(await import("./google-service")).clearSignupCookie();
    else await (await import("./google-service")).discardSignup();
    if(data.linkApple)(await import("./apple-service")).clearSignupCookie();
    else await (await import("./apple-service")).discardSignup();
    await s.startSession(row.id, data.remember);
    return s.shown(row);
  });

export const logout = createServerFn({method: "POST"})
  .handler(async () => {
    await (await import("./session")).endSession();
    return true;
  });
