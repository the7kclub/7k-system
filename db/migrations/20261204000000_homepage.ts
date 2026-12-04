import type {Knex} from "knex";
export async function up(k:Knex):Promise<void>{
  await k.schema.createTable("home_settings",t=>{
    t.string("id").primary();
    t.jsonb("settings").notNullable();
    t.integer("revision").notNullable().defaultTo(0);
    t.integer("updated_by").nullable().references("id").inTable("users").onDelete("SET NULL");
    t.timestamp("updated_at",{useTz:true}).notNullable().defaultTo(k.fn.now());
  });
}
export async function down(k:Knex):Promise<void>{await k.schema.dropTable("home_settings");}
