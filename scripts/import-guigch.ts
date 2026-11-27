/** An offline, explicit cutover import; it never contacts or guesses the source backend. */
import {readFile} from 'node:fs/promises';
import {z} from 'zod';
import {db} from '../src/server/db';
import {raceSchema,organizerSchema} from '../src/lib/races/model';
import {raceColumns,audit} from '../src/server/race-store';
const file=process.argv.find(a=>a.startsWith('--file='))?.slice(7);
if(!file)throw new Error('Use --file=<authorized-export.json>. Default is dry run. See docs/race-migration.md.');
const bundle=z.object({source:z.literal('guigch'),sourceRevision:z.string().min(1),accounts:z.record(z.string(),z.number().int().positive()),races:z.array(z.object({sourceId:z.string().min(1).max(100),ownerSourceId:z.string().nullable(),reviewStatus:z.enum(['published','draft','pending_verification','needs_changes','cancelled','postponed','archived']),race:z.unknown()})),organizers:z.array(z.object({sourceId:z.string(),userSourceId:z.string(),status:z.enum(['pending','verified','rejected']),profile:organizerSchema,reviewNote:z.string().max(4000)})).default([]),submissions:z.array(z.object({sourceId:z.string(),userSourceId:z.string(),kind:z.enum(['community','organizer']),status:z.enum(['pending','draft','needs_changes','approved']),raceSourceId:z.string().nullable(),payload:z.unknown(),reviewNote:z.string().max(4000)})).default([]),audit:z.array(z.object({actorSourceId:z.string(),action:z.string().min(1).max(50),targetSourceId:z.string().max(80),at:z.iso.datetime(),details:z.record(z.string(),z.unknown())})).default([])}).parse(JSON.parse(await readFile(file,'utf8')));
const mapped=(id:string)=>{const v=bundle.accounts[id];if(!v)throw new Error('Incomplete account mapping; import stopped.');return v;};
try {
 for(const rows of [bundle.races,bundle.organizers,bundle.submissions]){if(new Set(rows.map(r=>r.sourceId)).size!==rows.length)throw new Error('Duplicate source IDs; import stopped.');}
 for(const r of bundle.races){raceSchema.parse(r.race);if(r.ownerSourceId)mapped(r.ownerSourceId);}
 for(const o of bundle.organizers)mapped(o.userSourceId);
 for(const s of bundle.submissions){mapped(s.userSourceId);raceSchema.parse(s.payload);}
 for(const a of bundle.audit)mapped(a.actorSourceId);
 const ids=[...new Set(Object.values(bundle.accounts))];const users=await db()('users').whereIn('id',ids).select('id');if(users.length!==ids.length)throw new Error('Mapped club account is missing.');
 const counts={races:bundle.races.length,organizers:bundle.organizers.length,submissions:bundle.submissions.length,audit:bundle.audit.length,mappedAccounts:ids.length};
 if(!process.argv.includes('--apply')){console.log(JSON.stringify({mode:'dry-run',valid:true,...counts}));}
 else {
  if(!process.argv.includes('--approved-cutover'))throw new Error('Explicit owner-approved cutover required.');
  const actor=Number(process.argv.find(a=>a.startsWith('--actor='))?.slice(8));if(!actor||!(await db()('users').where({id:actor,role:'admin'}).first('id')))throw new Error('An authorized club administrator is required.');
  await db().transaction(async trx=>{
   await trx.raw('select pg_advisory_xact_lock(?)',[7289127]);
   const prior=await trx('app_meta').where({key:'guigch-cutover'}).first('value');
   if(prior){if(prior.value===bundle.sourceRevision)return;throw new Error('A cutover already exists; an explicit reconciliation is required.');}
   const raceIds=new Map<string,number>();
   for(const source of bundle.races){const [r]=await trx('races').insert({...raceColumns(raceSchema.parse(source.race)),source_id:source.sourceId,owner_id:source.ownerSourceId?mapped(source.ownerSourceId):null,review_status:source.reviewStatus}).onConflict('source_id').merge().returning('id');raceIds.set(source.sourceId,r.id);}
   for(const o of bundle.organizers){const {orgName,...details}=o.profile;const old=await trx('race_organizers').where({user_id:mapped(o.userSourceId)}).first();if(old)throw new Error('Organizer mapping conflicts with an existing club profile; reconcile before cutover.');await trx('race_organizers').insert({user_id:mapped(o.userSourceId),org_name:orgName,details:JSON.stringify(details),status:o.status,review_note:o.reviewNote});}
   for(const s of bundle.submissions){const raceId=s.raceSourceId?raceIds.get(s.raceSourceId):null;if(s.raceSourceId&&!raceId)throw new Error('Submission references an unmapped race.');await trx('race_submissions').insert({user_id:mapped(s.userSourceId),request_key:'guigch:'+s.sourceId,payload:JSON.stringify(raceSchema.parse(s.payload)),kind:s.kind,status:s.status,published_race_id:s.status==='approved'?raceId:null,race_id:s.status!=='approved'?raceId:null,review_note:s.reviewNote});}
   for(const a of bundle.audit)await trx('race_audit').insert({actor_id:mapped(a.actorSourceId),action:'import:'+a.action,target:a.targetSourceId,created_at:a.at,details:JSON.stringify(a.details)});
   await audit(trx,actor,'guigch_cutover',bundle.sourceRevision,counts);await trx('app_meta').insert({key:'guigch-cutover',value:bundle.sourceRevision});
  });console.log(JSON.stringify({mode:'cutover',...counts}));
 }
}finally{await db().destroy();}
