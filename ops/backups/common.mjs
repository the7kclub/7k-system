import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import pg from 'pg';
import {S3Client} from '@aws-sdk/client-s3';
export const PREFIX='backups/sevenk/v1/';
export const OMITTED=['sessions','password_reset_tokens','password_reset_requests','password_change_attempts','phone_login_challenges','phone_login_requests','auth_rate_limits'];
export const quote=value=>'"'+value.replaceAll('"','""')+'"';
export function database(value,{local=false}={}){
  const url=new URL(value??'');
  if(local){if(!['127.0.0.1','localhost','::1','[::1]'].includes(url.hostname))throw new Error('Restore checks may only use an isolated localhost database');}
  else{if(!url.hostname.endsWith('.neon.tech')||url.hostname.includes('-pooler.'))throw new Error('Backups require a direct Neon connection');url.searchParams.set('sslmode','verify-full');}
  return {url,client:new pg.Client({connectionString:url.href,connectionTimeoutMillis:30000})};
}
export function pgEnvironment(url){
  return {...process.env,PGHOST:url.hostname,PGPORT:url.port||'5432',PGDATABASE:decodeURIComponent(url.pathname.slice(1)),PGUSER:decodeURIComponent(url.username),PGPASSWORD:decodeURIComponent(url.password),...(url.hostname.endsWith('.neon.tech')?{PGSSLMODE:'verify-full',PGSSLROOTCERT:'system',PGCHANNELBINDING:'require'}:{PGSSLMODE:'disable'})};
}
export function r2(){
  const {R2_ACCOUNT_ID,R2_BUCKET,R2_ACCESS_KEY_ID,R2_SECRET_ACCESS_KEY}=process.env;
  if(!/^[a-f0-9]{32}$/i.test(R2_ACCOUNT_ID??'')||!R2_BUCKET||!R2_ACCESS_KEY_ID||!R2_SECRET_ACCESS_KEY)throw new Error('R2 backup storage is not configured');
  return {bucket:R2_BUCKET,client:new S3Client({region:'auto',endpoint:`https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,credentials:{accessKeyId:R2_ACCESS_KEY_ID,secretAccessKey:R2_SECRET_ACCESS_KEY},maxAttempts:3})};
}
/** Never log pg_dump/restore stderr: it can contain row data or private schema values. */
export function command(binary,args,env=process.env){return new Promise((resolve,reject)=>{
  const child=spawn(binary,args,{env,stdio:['ignore','pipe','pipe']});let out='';child.stdout.on('data',v=>{out+=v;});child.stderr.resume();
  child.on('error',()=>reject(new Error('Required backup command could not be started')));child.on('close',code=>code===0?resolve(out):reject(new Error(`Backup command failed (${binary.split('/').at(-1)}, exit ${code})`)));
});}
export async function fingerprints(client,omitted=[]){
  // timestamptz JSON must have one representation across cloud and local databases.
  await client.query("SET TIME ZONE 'UTC'");
  const tables=(await client.query("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename")).rows.map(v=>v.tablename);
  const result={};
  for(const table of tables){
    if(omitted.includes(table)){result[table]={rows:0,sha256:createHash('sha256').digest('hex')};continue;}
    const hash=createHash('sha256');const rows=(await client.query(`SELECT to_jsonb(t)::text AS value FROM public.${quote(table)} t ORDER BY to_jsonb(t)::text COLLATE "C"`)).rows;
    for(const row of rows)hash.update(row.value+'\n');result[table]={rows:rows.length,sha256:hash.digest('hex')};
  }return result;
}
export function backupKey(value){if(!new RegExp('^'+PREFIX+'[0-9TZ.-]+-[a-f0-9-]{36}\\.enc$').test(value??''))throw new Error('Invalid backup object key');return value;}
