import {pathToFileURL} from "node:url";
import {db}           from "../src/server/db";
import {hashPassword} from "../src/server/password";
import {nextClubNo}   from "../src/server/club";
import {seedDemo}     from "./seed";

/**
 * Bring the database up to date, then seed what the environment asks for.
 *
 * QA_EMAIL / QA_PASSWORD: the account maestro signs in with to look at the
 * preview. Set only there — production never gets them, so this seeds
 * nothing on the live site.
 *
 * Then the club's sample data, once (an admin can clear it for good).
 */
export async function migrate(): Promise<void> {
  const [, done] = await db().migrate.latest();
  if (done.length) console.log(`[migrate] ${done.join(", ")}`);

  const email    = process.env.QA_EMAIL?.trim().toLowerCase();
  const password = process.env.QA_PASSWORD;
  if (email && password) {
    const passwordHash = await hashPassword(password);
    await db().transaction(async (trx) => {
      const had = await trx("users").where({email}).first("id");
      if (had)
        await trx("users").where({id: had.id})
          .update({role: "admin", password_hash: passwordHash});
      else
        await trx("users").insert({
          email,
          name          : "QA",
          role          : "admin",
          password_hash : passwordHash,
          club_no       : await nextClubNo(trx),
        });
    });
  }

  await seedDemo();
}

// Run on its own (pnpm migrate) as well as from dev and start.
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  await migrate();
  await db().destroy();
}
