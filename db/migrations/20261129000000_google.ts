import type {Knex} from "knex";

export async function up(knex:Knex):Promise<void> {
  await knex.schema.createTable("google_accounts",t=>{
    t.integer("user_id").primary().references("users.id").onDelete("CASCADE");
    t.string("subject",255).notNullable().unique();
    t.string("email",320).notNullable();
    t.timestamp("linked_at",{useTz:true}).notNullable().defaultTo(knex.fn.now());
  });
  await knex.schema.createTable("google_oauth_states",t=>{
    t.string("state_hash",64).primary();t.string("browser_hash",64).notNullable();
    t.string("nonce_hash",64).notNullable();t.string("code_verifier",128).notNullable();
    t.string("redirect_uri",2048).notNullable();t.string("next_path",2048).notNullable();
    t.boolean("remember_me").notNullable();t.timestamp("expires_at",{useTz:true}).notNullable().index();
  });
  await knex.schema.createTable("google_pending_signups",t=>{
    t.string("nonce_hash",64).primary();t.string("subject",255).notNullable();
    t.string("email",320).notNullable();t.string("name",200).notNullable();
    t.boolean("remember_me").notNullable();t.timestamp("expires_at",{useTz:true}).notNullable().index();
  });
}
export async function down(knex:Knex):Promise<void> {
  await knex.schema.dropTable("google_pending_signups");await knex.schema.dropTable("google_oauth_states");await knex.schema.dropTable("google_accounts");
}
