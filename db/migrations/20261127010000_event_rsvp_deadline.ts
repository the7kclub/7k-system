import type {Knex} from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable("events", t => {
    t.timestamp("rsvp_closes_at", {useTz: true}).nullable();
    t.check("rsvp_closes_at IS NULL OR rsvp_closes_at <= starts_at", [], "events_rsvp_deadline_check");
  });
}
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable("events", t => {
    t.dropChecks("events_rsvp_deadline_check");
    t.dropColumn("rsvp_closes_at");
  });
}
