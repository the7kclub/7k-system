import type {EventItem, RaceItem} from "../server/types";
import {parts} from "./format";

/** A linked event's current date wins over a stale race entry, even across years. */
export function calendarSources(races: RaceItem[], events: EventItem[], year: number) {
  const ids = new Set(events.map(e => e.id));
  return {
    races: races.filter(r => Number(r.date.slice(0, 4)) === year && (!r.eventId || !ids.has(r.eventId))),
    runs: events.filter(e => parts(e.startsAt).y === year),
  };
}
