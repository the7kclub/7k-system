import type {Knex} from 'knex';
export async function up(k:Knex){
  await k.schema.alterTable('events',t=>{t.timestamp('ends_at',{useTz:true}).nullable();t.timestamp('cancelled_at',{useTz:true}).nullable();t.jsonb('experience').notNullable().defaultTo('{}');t.integer('revision').notNullable().defaultTo(0);});
  await k.raw('ALTER TABLE rsvps DROP CONSTRAINT IF EXISTS rsvps_status_check');
  await k.raw("ALTER TABLE rsvps ADD CONSTRAINT rsvps_status_check CHECK (status IN ('going','waitlist','maybe','declined','pending'))");
  await k.schema.alterTable('rsvps',t=>{t.integer('plus_ones').notNullable().defaultTo(0).checkBetween([0,5]);t.jsonb('details').notNullable().defaultTo('{}');t.boolean('notify').notNullable().defaultTo(true);});
  await k.schema.alterTable('event_comments',t=>{t.boolean('announcement').notNullable().defaultTo(false);t.timestamp('edited_at',{useTz:true}).nullable();});
  await k.schema.createTable('event_reports',t=>{t.increments('id');t.integer('comment_id').notNullable().references('event_comments.id').onDelete('CASCADE');t.integer('user_id').notNullable().references('users.id').onDelete('CASCADE');t.timestamp('created_at',{useTz:true}).defaultTo(k.fn.now());t.unique(['comment_id','user_id']);});
  await k.schema.createTable('event_notifications',t=>{t.increments('id');t.integer('event_id').notNullable().references('events.id').onDelete('CASCADE');t.integer('user_id').notNullable().references('users.id').onDelete('CASCADE');t.string('kind',40).notNullable();t.string('dedupe',200).notNullable();t.text('body').notNullable().defaultTo('');t.timestamp('created_at',{useTz:true}).notNullable().defaultTo(k.fn.now());t.timestamp('read_at',{useTz:true}).nullable();t.unique(['user_id','dedupe']);t.index(['user_id','created_at']);});
  await k.schema.createTable('event_audit',t=>{t.increments('id');t.integer('event_id').notNullable().references('events.id').onDelete('CASCADE');t.integer('actor_id').nullable().references('users.id').onDelete('SET NULL');t.integer('subject_id').nullable().references('users.id').onDelete('SET NULL');t.string('action',40).notNullable();t.timestamp('created_at',{useTz:true}).notNullable().defaultTo(k.fn.now());});
}
export async function down(k:Knex){
  for(const table of ['event_audit','event_notifications','event_reports'])await k.schema.dropTable(table);
  await k.schema.alterTable('event_comments',t=>{t.dropColumn('announcement');t.dropColumn('edited_at');});
  await k('rsvps').where({status:'pending'}).update({status:'maybe'});
  await k.raw('ALTER TABLE rsvps DROP CONSTRAINT IF EXISTS rsvps_status_check');
  await k.raw("ALTER TABLE rsvps ADD CONSTRAINT rsvps_status_check CHECK (status IN ('going','waitlist','maybe','declined'))");
  await k.schema.alterTable('rsvps',t=>{t.dropColumn('plus_ones');t.dropColumn('details');t.dropColumn('notify');});
  await k.schema.alterTable('events',t=>{t.dropColumn('ends_at');t.dropColumn('cancelled_at');t.dropColumn('experience');t.dropColumn('revision');});
}
