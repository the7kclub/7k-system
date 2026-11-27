import type {Knex} from "knex";

export async function up(knex:Knex):Promise<void> {
  await knex.schema.createTable("strava_accounts",t=>{
    t.integer("user_id").primary().references("users.id").onDelete("CASCADE");
    t.bigInteger("athlete_id").notNullable().unique();
    t.string("athlete_name",200).notNullable();
    t.text("token_ciphertext").notNullable();
    t.string("scope",500).notNullable().defaultTo("read");
    t.timestamp("linked_at",{useTz:true}).notNullable().defaultTo(knex.fn.now());
    t.timestamp("updated_at",{useTz:true}).notNullable().defaultTo(knex.fn.now());
  });
  await knex.schema.createTable("strava_oauth_states",t=>{
    t.string("state_hash",64).primary();
    t.string("browser_hash",64).notNullable();
    t.integer("user_id").nullable().references("users.id").onDelete("CASCADE");
    t.string("next_path",2048).notNullable();
    t.boolean("remember_me").notNullable().defaultTo(true);
    t.timestamp("expires_at",{useTz:true}).notNullable().index();
  });
  await knex.schema.createTable("strava_pending_signups",t=>{
    t.string("nonce_hash",64).primary();
    t.bigInteger("athlete_id").notNullable();
    t.string("athlete_name",200).notNullable();
    t.text("token_ciphertext").notNullable();
    t.string("scope",500).notNullable().defaultTo("read");
    t.boolean("remember_me").notNullable().defaultTo(true);
    t.timestamp("expires_at",{useTz:true}).notNullable().index();
  });
}
export async function down(knex:Knex):Promise<void> {
  await knex.schema.dropTable("strava_pending_signups");
  await knex.schema.dropTable("strava_oauth_states");
  await knex.schema.dropTable("strava_accounts");
}
