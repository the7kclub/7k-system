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
});

export const me = createServerFn({method: "GET"})
  .handler(async (): Promise<User | null> =>
    (await import("./session")).currentUser());

export const login = createServerFn({method: "POST"})
  .inputValidator(Credentials)
  .handler(async ({data}): Promise<User> => {
    const {db}            = await import("./db");
    const {checkPassword} = await import("./password");
    const s               = await import("./session");
    const row = await db()<UserRow>("users").where({email: data.email})
      .first();
    if (!row || !(await checkPassword(data.password, row.password_hash)))
      throw new Error("Имэйл эсвэл нууц үг буруу");
    await s.startSession(row.id);
    return s.shown(row);
  });

export const register = createServerFn({method: "POST"})
  .inputValidator(Credentials.extend({
    name     : z.string().trim().max(200),
    password : z.string().min(8, "Нууц үг 8-аас дээш тэмдэгт").max(1000),
  }))
  .handler(async ({data}): Promise<User> => {
    const {db}           = await import("./db");
    const {hashPassword} = await import("./password");
    const s              = await import("./session");
    const taken = await db()("users").where({email: data.email}).first("id");
    if (taken) throw new Error("Энэ имэйлээр бүртгэл байна");
    // The first account of a new app runs it.
    const [{n}] = await db()("users").count<{n: string}[]>("* as n");
    const [row] = await db()<UserRow>("users").insert({
      email         : data.email,
      name          : data.name,
      role          : Number(n) === 0 ? "admin" : "user",
      password_hash : await hashPassword(data.password),
    }).returning("*");
    await s.startSession(row.id);
    return s.shown(row);
  });

export const logout = createServerFn({method: "POST"})
  .handler(async () => {
    await (await import("./session")).endSession();
    return true;
  });
