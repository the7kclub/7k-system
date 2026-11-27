import {z}              from "zod";
import {createServerFn} from "@tanstack/react-start";
import type {RaceItem}  from "./types";

// The calendar of races in Mongolia — 7K's own and the others worth a trip.
//
// ⛔ This file is loaded by the browser too — only the handlers are cut
// out of it. Everything server-side is imported INSIDE a handler.

export const listRaces = createServerFn({method: "GET"})
  .inputValidator(z.object({year: z.number().int().min(2000).max(2100)}))
  .handler(async ({data}): Promise<RaceItem[]> => {
    const {db} = await import("./db");
    const published = new Set(await db()("events").where({published: true}).pluck("id"));
    const rows = await db()("races")
      .where({review_status: "published"})
      .where("date", ">=", `${data.year}-01-01`)
      .where("date", "<=", `${data.year}-12-31`)
      .orderBy([{column: "date"}, {column: "id"}]);
    return rows.map((r): RaceItem => ({
      id         : r.id,
      title      : r.title,
      date       : r.date,
      dateApprox : !!r.date_approx,
      place      : r.place,
      distances  : r.distances,
      organizer  : r.organizer,
      url        : r.url,
      is7k       : !!r.is_7k,
      eventId    : published.has(r.event_id) ? r.event_id : null,
      isDemo     : !!r.is_demo,
    }));
  });
