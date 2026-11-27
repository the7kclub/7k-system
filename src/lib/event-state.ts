/** A deadline never extends beyond the start, including older events with no override. */
export function rsvpDeadline(startsAt: string | Date, closesAt?: string | Date | null): number {
  return Math.min(new Date(startsAt).getTime(), new Date(closesAt ?? startsAt).getTime());
}
export function eventPhase(startsAt: string | Date, closesAt?: string | Date | null, now = Date.now()): "open" | "closed" | "past" {
  if (now >= new Date(startsAt).getTime()) return "past";
  return now >= rsvpDeadline(startsAt, closesAt) ? "closed" : "open";
}
