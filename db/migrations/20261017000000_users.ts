import type {Knex} from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable("users", (t) => {
    t.increments("id").primary();
    t.string("email", 320).notNullable().unique();
    t.string("name", 200).notNullable().defaultTo("");
    t.string("password_hash", 300).notNullable();
    t.string("role", 20).notNullable().defaultTo("user");
    t.timestamp("created_at", {useTz: true}).notNullable()
      .defaultTo(knex.fn.now());
  });
  await knex.schema.createTable("sessions", (t) => {
    t.string("token_hash", 64).primary();
    t.integer("user_id").notNullable().references("users.id")
      .onDelete("CASCADE");
    t.timestamp("expires_at", {useTz: true}).notNullable();
    t.timestamp("created_at", {useTz: true}).notNullable()
      .defaultTo(knex.fn.now());
    t.index(["user_id"]);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable("sessions");
  await knex.schema.dropTable("users");
}
