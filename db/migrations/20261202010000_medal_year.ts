import type {Knex} from "knex";

export async function up(k:Knex):Promise<void>{
  await k.schema.alterTable("member_medals",t=>{t.integer("earned_year").nullable();});
  await k("member_medals").whereNotNull("earned_on").update({earned_year:k.raw("substring(earned_on from 1 for 4)::integer")});
}
export async function down(k:Knex):Promise<void>{
  await k.schema.alterTable("member_medals",t=>{t.dropColumn("earned_year");});
}
