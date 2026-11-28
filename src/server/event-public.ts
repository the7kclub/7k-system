import type {Knex} from "knex";
import type {EventRow} from "./club";

export function publishedEvents(k: Knex, signedIn=false):Promise<EventRow[]> {
  return k<EventRow>("events").where({published: true}).whereRaw("coalesce(experience->>'visibility','public') != 'unlisted'").modify(q=>{if(!signedIn)q.whereRaw("coalesce(experience->>'visibility','public') != 'members'");})
    .orderBy([{column: "starts_at", order: "desc"}, {column: "id", order: "desc"}]);
}
