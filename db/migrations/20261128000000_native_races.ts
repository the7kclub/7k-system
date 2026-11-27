import type {Knex} from 'knex';
export async function up(k:Knex) {
  await k.schema.alterTable('races', t=>{
    t.text('name_en').notNullable().defaultTo(''); t.text('location_en').notNullable().defaultTo(''); t.text('organizer_en').notNullable().defaultTo('');
    t.string('category',20).notNullable().defaultTo('road'); t.string('registration_status',20).notNullable().defaultTo('open');
    t.jsonb('distance_options').notNullable().defaultTo(k.raw("'[]'::jsonb"));
    t.text('description_mn').notNullable().defaultTo('');t.text('description_en').notNullable().defaultTo('');
    t.integer('elevation_gain_m');t.text('price_info').notNullable().defaultTo('');t.string('reg_deadline',10);t.text('course_map_url').notNullable().defaultTo('');
    t.string('review_status',30).notNullable().defaultTo('published');t.integer('owner_id').references('users.id').onDelete('SET NULL');
    t.string('source_id',100).unique();t.timestamp('updated_at',{useTz:true}).notNullable().defaultTo(k.fn.now());
  });
  await k.schema.createTable('race_organizers',t=>{
    t.increments('id');t.integer('user_id').notNullable().unique().references('users.id').onDelete('CASCADE');
    t.string('org_name',200).notNullable();t.jsonb('details').notNullable();t.string('status',20).notNullable().defaultTo('pending');
    t.text('review_note').notNullable().defaultTo('');t.integer('reviewed_by').references('users.id');t.timestamp('reviewed_at',{useTz:true});t.timestamps(true,true);
  });
  await k.schema.createTable('race_submissions',t=>{
    t.increments('id');t.integer('user_id').notNullable().references('users.id').onDelete('CASCADE');t.string('request_key',100).notNullable();t.unique(['user_id','request_key']);
    t.jsonb('payload').notNullable();t.string('kind',20).notNullable();t.string('status',20).notNullable().defaultTo('pending');
    t.integer('race_id').references('races.id').onDelete('SET NULL');t.integer('published_race_id').references('races.id').onDelete('SET NULL');
    t.text('review_note').notNullable().defaultTo('');t.integer('reviewed_by').references('users.id');t.timestamp('reviewed_at',{useTz:true});t.timestamps(true,true);
  });
  await k.schema.createTable('race_audit',t=>{
    t.increments('id');t.integer('actor_id').references('users.id').onDelete('SET NULL');t.string('action',60).notNullable();t.string('target',100).notNullable();t.jsonb('details').notNullable().defaultTo('{}');t.timestamp('created_at',{useTz:true}).notNullable().defaultTo(k.fn.now());
  });
  await k.schema.createTable('race_mfa',t=>{
    t.integer('user_id').primary().references('users.id').onDelete('CASCADE');t.text('secret_ciphertext').notNullable();t.boolean('verified').notNullable().defaultTo(false);
    t.bigInteger('last_step').notNullable().defaultTo(-1);t.integer('failures').notNullable().defaultTo(0);t.timestamp('locked_until',{useTz:true});t.timestamps(true,true);
  });
  await k.schema.alterTable('sessions',t=>{t.timestamp('race_mfa_at',{useTz:true});});
}
export async function down(k:Knex) {
  await k.schema.alterTable('sessions',t=>t.dropColumn('race_mfa_at'));
  for(const table of ['race_mfa','race_audit','race_submissions','race_organizers'])await k.schema.dropTable(table);
  await k.schema.alterTable('races',t=>{for(const col of ['name_en','location_en','organizer_en','category','registration_status','distance_options','description_mn','description_en','elevation_gain_m','price_info','reg_deadline','course_map_url','review_status','owner_id','source_id','updated_at'])t.dropColumn(col);});
}
