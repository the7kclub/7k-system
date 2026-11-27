import type {Knex} from "knex";
import type {EventRow} from "./club";

export function publishedEvents(k: Knex) {
  return k<EventRow>("events").where({published: true})
    .orderBy([{column: "starts_at", order: "desc"}, {column: "id", order: "desc"}]);
}
