import {createHash, randomBytes} from "node:crypto";
import {db}                      from "./db";
import type {User}               from "./types";
import {
  deleteCookie, getCookie, getRequestHeader, getRequestUrl, setCookie,
} from "@tanstack/react-start/server";

// ⛔ Server only. Imported from inside server function handlers (await
// import), never at the top of a file the browser also loads — a top-level
// import drags knex and node:crypto into the client bundle.
//
// The browser holds an opaque token in an httpOnly cookie; the database
// holds only its hash.
const COOKIE = "session";
const DAYS   = 30;

export interface UserRow extends User {
  password_hash: string;
}

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

// Behind nginx the request reaches node as plain http; the proxy says what
// the browser used.
const https = () => (getRequestHeader("x-forwarded-proto")
  ?? getRequestUrl().protocol.replace(":", "")) === "https";

export const shown = ({id, email, name, role}: UserRow): User =>
  ({id, email, name, role});

export async function startSession(userId: number): Promise<void> {
  const token   = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + DAYS * 86_400_000);
  await db()("sessions").insert({
    token_hash : sha256(token),
    user_id    : userId,
    expires_at : expires,
  });
  setCookie(COOKIE, token, {
    path     : "/",
    httpOnly : true,
    sameSite : "lax",
    secure   : https(),
    maxAge   : DAYS * 86_400,
  });
}

export async function endSession(): Promise<void> {
  const token = getCookie(COOKIE);
  if (token)
    await db()("sessions").where({token_hash: sha256(token)}).delete();
  deleteCookie(COOKIE, {path: "/"});
}

/** The signed-in user of this request, or null. */
export async function currentUser(): Promise<User | null> {
  const token = getCookie(COOKIE);
  if (!token) return null;
  const row = await db()<UserRow>("users")
    .join("sessions", "sessions.user_id", "users.id")
    .where("sessions.token_hash", sha256(token))
    .where("sessions.expires_at", ">", new Date())
    .first("users.*");
  return row ? shown(row) : null;
}

/** The signed-in user, or an error — the first line of every server
 *  function that needs one. */
export async function requireUser(): Promise<User> {
  const user = await currentUser();
  if (!user) throw new Error("Нэвтрэх шаардлагатай");
  return user;
}
