import {promisify} from "node:util";
import {randomBytes, scrypt, timingSafeEqual} from "node:crypto";

const derive = promisify(scrypt) as (
  password : string,
  salt     : Buffer,
  length   : number,
) => Promise<Buffer>;

const LENGTH = 32;

/** «scrypt$<salt>$<hash>», both base64url. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await derive(password, salt, LENGTH);
  return `scrypt$${salt.toString("base64url")}$${hash.toString("base64url")}`;
}

export async function checkPassword(
  password : string,
  stored   : string,
): Promise<boolean> {
  const [kind, salt, hash] = stored.split("$");
  if (kind !== "scrypt" || !salt || !hash) return false;
  const want = Buffer.from(hash, "base64url");
  const got  = await derive(password, Buffer.from(salt, "base64url"),
    want.length);
  return got.length === want.length && timingSafeEqual(got, want);
}
