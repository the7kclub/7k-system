import type {Knex} from "knex";

// 7K: the club — runners' numbers, events, rsvps, attendance, challenges,
// the race calendar and the shop.
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable("users", (t) => {
    t.boolean("is_demo").notNullable().defaultTo(false);
    t.integer("club_no");
  });
  await knex("users").update({club_no: knex.ref("id")});
  await knex.schema.alterTable("users", (t) => {
    t.integer("club_no").notNullable().alter();
    t.unique(["club_no"]);
  });

  await knex.schema.createTable("app_meta", (t) => {
    t.string("key", 100).primary();
    t.text("value").notNullable().defaultTo("");
  });

  await knex.schema.createTable("events", (t) => {
    t.increments("id").primary();
    t.string("title", 200).notNullable();
    t.string("kind", 20).notNullable().defaultTo("weekly")
      .checkIn(["weekly", "race", "social"]);
    t.string("theme", 20).notNullable().defaultTo("dawn")
      .checkIn(["dawn", "ember", "snow", "night"]);
    t.timestamp("starts_at", {useTz: true}).notNullable();
    t.string("place", 300).notNullable().defaultTo("");
    t.string("map_query", 300).notNullable().defaultTo("");
    t.decimal("distance_km", 5, 2).notNullable().defaultTo(0);
    t.integer("fee_mnt").notNullable().defaultTo(0);
    t.integer("capacity").nullable();
    t.text("description").notNullable().defaultTo("");
    t.text("cover_url").nullable();
    t.string("sticker", 16).notNullable().defaultTo("");
    t.string("checkin_code", 4).notNullable();
    t.boolean("published").notNullable().defaultTo(true);
    t.boolean("is_demo").notNullable().defaultTo(false);
    t.timestamp("created_at", {useTz: true}).notNullable()
      .defaultTo(knex.fn.now());
    t.index(["starts_at"]);
  });

  await knex.schema.createTable("rsvps", (t) => {
    t.increments("id").primary();
    t.integer("event_id").notNullable().references("events.id")
      .onDelete("CASCADE");
    t.integer("user_id").notNullable().references("users.id")
      .onDelete("CASCADE");
    t.string("status", 20).notNullable()
      .checkIn(["going", "waitlist", "maybe", "declined"]);
    t.timestamp("created_at", {useTz: true}).notNullable()
      .defaultTo(knex.fn.now());
    t.timestamp("updated_at", {useTz: true}).notNullable()
      .defaultTo(knex.fn.now());
    t.unique(["event_id", "user_id"]);
    t.index(["user_id"]);
  });

  await knex.schema.createTable("attendance", (t) => {
    t.increments("id").primary();
    t.integer("event_id").notNullable().references("events.id")
      .onDelete("CASCADE");
    t.integer("user_id").notNullable().references("users.id")
      .onDelete("CASCADE");
    t.timestamp("checked_at", {useTz: true}).notNullable()
      .defaultTo(knex.fn.now());
    t.integer("by_user_id").nullable().references("users.id")
      .onDelete("SET NULL");
    t.unique(["event_id", "user_id"]);
    t.index(["user_id"]);
  });

  await knex.schema.createTable("event_comments", (t) => {
    t.increments("id").primary();
    t.integer("event_id").notNullable().references("events.id")
      .onDelete("CASCADE");
    t.integer("user_id").notNullable().references("users.id")
      .onDelete("CASCADE");
    t.text("body").notNullable();
    t.timestamp("created_at", {useTz: true}).notNullable()
      .defaultTo(knex.fn.now());
    t.index(["event_id"]);
  });

  await knex.schema.createTable("event_reactions", (t) => {
    t.integer("event_id").notNullable().references("events.id")
      .onDelete("CASCADE");
    t.integer("user_id").notNullable().references("users.id")
      .onDelete("CASCADE");
    t.string("emoji", 16).notNullable();
    t.primary(["event_id", "user_id", "emoji"]);
  });

  await knex.schema.createTable("challenges", (t) => {
    t.increments("id").primary();
    t.string("title", 200).notNullable();
    t.text("description").notNullable().defaultTo("");
    t.integer("target_km").notNullable();
    t.string("starts_on", 10).notNullable();
    t.string("ends_on", 10).notNullable();
    t.string("sticker", 16).notNullable().defaultTo("");
    t.boolean("published").notNullable().defaultTo(true);
    t.boolean("is_demo").notNullable().defaultTo(false);
  });

  await knex.schema.createTable("challenge_members", (t) => {
    t.integer("challenge_id").notNullable().references("challenges.id")
      .onDelete("CASCADE");
    t.integer("user_id").notNullable().references("users.id")
      .onDelete("CASCADE");
    t.timestamp("joined_at", {useTz: true}).notNullable()
      .defaultTo(knex.fn.now());
    t.primary(["challenge_id", "user_id"]);
  });

  await knex.schema.createTable("races", (t) => {
    t.increments("id").primary();
    t.string("title", 200).notNullable();
    t.string("date", 10).notNullable();
    t.boolean("date_approx").notNullable().defaultTo(false);
    t.string("place", 300).notNullable().defaultTo("");
    t.string("distances", 200).notNullable().defaultTo("");
    t.string("organizer", 200).notNullable().defaultTo("");
    t.text("url").nullable();
    t.boolean("is_7k").notNullable().defaultTo(false);
    t.integer("event_id").nullable().references("events.id")
      .onDelete("SET NULL");
    t.boolean("is_demo").notNullable().defaultTo(false);
    t.index(["date"]);
  });

  await knex.schema.createTable("products", (t) => {
    t.increments("id").primary();
    t.string("name", 200).notNullable();
    t.text("description").notNullable().defaultTo("");
    t.integer("price_mnt").notNullable();
    t.text("image_url").nullable();
    t.jsonb("sizes").notNullable().defaultTo(knex.raw("'[]'::jsonb"));
    t.boolean("in_stock").notNullable().defaultTo(true);
    t.boolean("published").notNullable().defaultTo(true);
    t.integer("sort").notNullable().defaultTo(0);
    t.boolean("is_demo").notNullable().defaultTo(false);
  });

  await knex.schema.createTable("orders", (t) => {
    t.increments("id").primary();
    t.string("code", 20).notNullable().unique();
    t.integer("user_id").notNullable().references("users.id");
    t.string("status", 20).notNullable().defaultTo("new")
      .checkIn(["new", "confirmed", "ready", "picked_up", "cancelled"]);
    t.integer("total_mnt").notNullable();
    t.string("phone", 40).notNullable();
    t.text("note").notNullable().defaultTo("");
    t.timestamp("created_at", {useTz: true}).notNullable()
      .defaultTo(knex.fn.now());
    t.index(["user_id"]);
  });

  await knex.schema.createTable("order_items", (t) => {
    t.increments("id").primary();
    t.integer("order_id").notNullable().references("orders.id")
      .onDelete("CASCADE");
    t.integer("product_id").nullable().references("products.id")
      .onDelete("SET NULL");
    t.string("name", 200).notNullable();
    t.string("size", 40).notNullable().defaultTo("");
    t.integer("qty").notNullable();
    t.integer("price_mnt").notNullable();
    t.index(["order_id"]);
  });
}

export async function down(knex: Knex): Promise<void> {
  for (const table of [
    "order_items", "orders", "products", "races", "challenge_members",
    "challenges", "event_reactions", "event_comments", "attendance", "rsvps",
    "events", "app_meta",
  ]) await knex.schema.dropTableIfExists(table);
  await knex.schema.alterTable("users", (t) => {
    t.dropUnique(["club_no"]);
    t.dropColumn("club_no");
    t.dropColumn("is_demo");
  });
}
