import type {Knex} from "knex";
import type {EventRow} from "./club";
import type {RsvpStatus} from "./types";
import * as club from "./club";
import {eventPhase} from "../lib/event-state";

/** The event lock serializes capacity, waitlist and expiry checks with organizer edits. */
export async function respond(k: Knex, userId: number, eventId: number, answer: "going" | "maybe" | "declined") {
    return k.transaction(async (trx) => {
      const event = await trx<EventRow>("events")
        .where({id: eventId}).forUpdate().first();
      if (!event || !event.published) throw new Error("Арга хэмжээ олдсонгүй");
      if (eventPhase(event.starts_at, event.rsvp_closes_at) !== "open")
        throw new Error("Энэ гүйлтийн бүртгэл хаагдсан");

      const had = await trx("rsvps")
        .where({event_id: event.id, user_id: userId}).first();
      let status: RsvpStatus = answer;
      if (status === "going") {
        if (had?.status === "going" || had?.status === "waitlist")
          status = had.status;
        else if (event.capacity != null) {
          const [{n}] = await trx("rsvps")
            .where({event_id: event.id, status: "going"})
            .count<{n: string}[]>("* as n");
          if (Number(n) >= Number(event.capacity)) status = "waitlist";
        }
      }

      if (!had)
        await trx("rsvps").insert({event_id: event.id, user_id: userId,
          status});
      else if (had.status !== status)
        await trx("rsvps").where({id: had.id})
          .update({status, updated_at: trx.fn.now()});

      if (had?.status === "going" && status !== "going")
        await club.promoteWaitlist(trx, event);
      return club.eventItem(trx, event.id, userId);
    });
}

/** Withdrawal remains possible until the start; a closed waitlist is never promoted. */
export async function withdraw(k: Knex, userId: number, eventId: number) {
  return k.transaction(async trx => {
    const event = await trx<EventRow>("events").where({id: eventId}).forUpdate().first();
    if (!event || !event.published) throw new Error("Арга хэмжээ олдсонгүй");
    if (new Date(event.starts_at).getTime() <= Date.now()) throw new Error("Өнгөрсөн арга хэмжээний бүртгэлийг өөрчлөх боломжгүй.");
    const [gone] = await trx("rsvps").where({event_id: eventId, user_id: userId}).delete().returning("status");
    if (gone?.status === "going") await club.promoteWaitlist(trx, event);
    return club.eventItem(trx, eventId, userId);
  });
}
