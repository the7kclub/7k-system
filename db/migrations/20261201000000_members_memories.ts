import type {Knex} from "knex";

export async function up(k:Knex):Promise<void>{
  await k.schema.createTable("club_media",t=>{
    t.uuid("id").primary();t.integer("user_id").notNullable().references("users.id").onDelete("CASCADE");
    t.string("purpose",20).notNullable().checkIn(["avatar","medal","event"]);
    t.text("storage_path").nullable();t.text("external_url").nullable();t.string("mime_type",60).nullable();
    t.timestamp("created_at",{useTz:true}).notNullable().defaultTo(k.fn.now());t.index(["user_id","created_at"]);
  });
  await k.schema.createTable("member_details",t=>{
    t.integer("user_id").primary().references("users.id").onDelete("CASCADE");
    t.uuid("avatar_media_id").nullable().references("club_media.id").onDelete("SET NULL");
    t.text("instagram_url").notNullable().defaultTo("");t.text("strava_url").notNullable().defaultTo("");
  });
  await k.schema.createTable("member_medals",t=>{
    t.increments("id");t.integer("user_id").notNullable().references("users.id").onDelete("CASCADE");
    t.string("title",200).notNullable();t.string("race_name",200).notNullable().defaultTo("");
    t.string("earned_on",10).nullable();t.string("distance",60).notNullable().defaultTo("");
    t.uuid("media_id").nullable().references("club_media.id").onDelete("SET NULL");
    t.timestamp("created_at",{useTz:true}).notNullable().defaultTo(k.fn.now());t.index(["user_id"]);
  });
  await k.schema.createTable("event_photos",t=>{
    t.increments("id");t.integer("event_id").notNullable().references("events.id").onDelete("CASCADE");
    t.integer("user_id").notNullable().references("users.id").onDelete("CASCADE");
    t.uuid("media_id").notNullable().unique().references("club_media.id").onDelete("CASCADE");
    t.string("caption",500).notNullable().defaultTo("");t.boolean("published").notNullable().defaultTo(true);
    t.timestamp("created_at",{useTz:true}).notNullable().defaultTo(k.fn.now());t.index(["event_id","published"]);
  });
}
export async function down(k:Knex):Promise<void>{
  for(const table of ["event_photos","member_medals","member_details","club_media"])await k.schema.dropTable(table);
}
