import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {db} from "./db";
import {respond, withdraw} from "./event-rsvp";
import {eventItems, nextClubNo} from "./club";
import {publishedEvents} from "./event-public";
import {eventPhase, rsvpDeadline} from "../lib/event-state";
import {calendarSources} from "../lib/calendar-events";
import type {RaceItem} from "./types";

const hour = 3600000;
test("RSVP expires exactly at the organizer deadline; fallback and start boundary agree", () => {
  const start = new Date(Date.now() + hour * 2), close = new Date(start.getTime() - hour);
  assert.equal(eventPhase(start, close, close.getTime() - 1), "open");
  assert.equal(eventPhase(start, close, close.getTime()), "closed");
  assert.equal(eventPhase(start, close, start.getTime()), "past");
  assert.equal(rsvpDeadline(start, null), start.getTime());
  assert.equal(rsvpDeadline(start, new Date(start.getTime() + hour)), start.getTime());
});

test("public archive, deadline enforcement, capacity and waitlist work together without modifying real rows", async () => {
  const rollback = new Error("rollback fixtures");
  try {
    await db().transaction(async trx => {
      const users: number[] = [];
      for (let i = 0; i < 3; i++) {
        const [u] = await trx("users").insert({name: "Тест гүйгч", email: `event-${randomUUID()}@test.invalid`, password_hash: "disabled", role: "user", club_no: await nextClubNo(trx)}).returning("id");
        users.push(u.id);
      }
      const starts = new Date(Date.now() + hour * 4);
      const [event] = await trx("events").insert({title: "Тест урилга", starts_at: starts, rsvp_closes_at: new Date(Date.now() + hour), capacity: 1, checkin_code: "0000", published: true}).returning("id");
      const first = await respond(trx, users[0], event.id, "going");
      assert.equal(first.my?.status, "going");
      assert.equal((await respond(trx, users[1], event.id, "going")).my?.status, "waitlist");
      await withdraw(trx, users[0], event.id);
      assert.equal((await trx("rsvps").where({event_id: event.id, user_id: users[1]}).first()).status, "going");
      assert.equal((await respond(trx, users[2], event.id, "going")).my?.status, "waitlist");
      await trx("events").where({id: event.id}).update({rsvp_closes_at: new Date(Date.now() - 1)});
      for (const answer of ["going", "maybe", "declined"] as const)
        await assert.rejects(respond(trx, users[0], event.id, answer), /бүртгэл хаагдсан/);
      await withdraw(trx, users[1], event.id);
      assert.equal((await trx("rsvps").where({event_id: event.id, user_id: users[2]}).first()).status, "waitlist", "closed waitlist cannot silently confirm a new guest");
      const [past] = await trx("events").insert({title: "Тест архив", starts_at: new Date(Date.now() - hour * 24), published: true, checkin_code: "0000"}).returning("id");
      const [draft] = await trx("events").insert({title: "Тест ноорог", starts_at: starts, published: false, checkin_code: "0000"}).returning("id");
      await assert.rejects(respond(trx, users[0], draft.id, "going"), /олдсонгүй/);
      await assert.rejects(respond(trx, users[0], past.id, "going"), /хаагдсан/);
      await assert.rejects(withdraw(trx, users[0], past.id), /Өнгөрсөн/);
      const published = await publishedEvents(trx);
      assert(published.some(e => e.id === past.id)); assert(published.some(e => e.id === event.id)); assert(!published.some(e => e.id === draft.id));
      const items = await eventItems(trx, published.filter(e => e.id === event.id || e.id === past.id), null);
      assert(items.every(e => e.my === null));
      const race: RaceItem = {id: 1, title: "Хуучин огноо", date: "2025-01-01", dateApprox: false, place: "", distances: "7 км", organizer: "7K", is7k: true, eventId: event.id, url: null, isDemo: false};
      assert.equal(calendarSources([race], items, 2025).races.length, 0, "linked race never duplicates or keeps an old date");
      const eventYear = new Intl.DateTimeFormat("en", {timeZone: "Asia/Ulaanbaatar", year: "numeric"}).format(starts);
      assert(calendarSources([race], items, Number(eventYear)).runs.some(e => e.id === event.id));
      const old = items.find(e => e.id === past.id)!;
      assert(calendarSources([], items, Number(new Intl.DateTimeFormat("en", {timeZone: "Asia/Ulaanbaatar", year: "numeric"}).format(new Date(old.startsAt)))).runs.some(e => e.id === past.id));
      throw rollback;
    });
  } catch (error) {if (error !== rollback) throw error;}
});
test.after(async () => {await db().destroy();});
