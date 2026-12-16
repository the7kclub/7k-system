import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm,stat} from 'node:fs/promises';
import {createWriteStream} from 'node:fs';
import {pipeline} from 'node:stream/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {GetObjectCommand,ListObjectsV2Command} from '@aws-sdk/client-s3';
import {database,pgEnvironment,r2,command,fingerprints,PREFIX,backupKey} from './common.mjs';
import {decryptFile,fileHash} from './crypto.mjs';
const {client:db,url}=database(process.env.RESTORE_DATABASE_URL,{local:true});const storage=r2();
const temporary=await mkdtemp(path.join(tmpdir(),'sevenk-restore-'));
try{
  await db.connect();
  assert.equal(Number((await db.query("SELECT count(*) AS n FROM pg_tables WHERE schemaname='public'")).rows[0].n),0,'Restore target must be empty; nothing was overwritten');
  let key=process.env.BACKUP_OBJECT_KEY;
  if(!key){let token;const objects=[];do{const page=await storage.client.send(new ListObjectsV2Command({Bucket:storage.bucket,Prefix:PREFIX,ContinuationToken:token}));objects.push(...(page.Contents??[]));token=page.IsTruncated?page.NextContinuationToken:undefined;}while(token);key=objects.filter(o=>{try{backupKey(o.Key);return true;}catch{return false;}}).sort((a,b)=>b.LastModified-a.LastModified)[0]?.Key;}
  backupKey(key);
  const encrypted=path.join(temporary,'download.enc'),archive=path.join(temporary,'package.tar');
  const object=await storage.client.send(new GetObjectCommand({Bucket:storage.bucket,Key:key}));assert(object.Body);
  await pipeline(object.Body,createWriteStream(encrypted,{mode:0o600,flags:'wx'}));
  if(object.Metadata?.sha256)assert.equal(await fileHash(encrypted),object.Metadata.sha256,'Stored checksum mismatch');
  await decryptFile(encrypted,archive,process.env.BACKUP_ENCRYPTION_KEY);
  const entries=(await command('tar',['-tf',archive])).trim().split('\n');
  assert(entries.every(e=>/^payload\/(?:|media\/?|manifest\.json|database\.dump|media\/[a-f0-9-]{36})$/.test(e)),'Unexpected archive entry');
  await command('tar',['-xf',archive,'-C',temporary,'--no-same-owner']);
  const payload=path.join(temporary,'payload'),manifest=JSON.parse(await readFile(path.join(payload,'manifest.json'),'utf8'));
  assert.equal(manifest.format,1);assert.equal(await fileHash(path.join(payload,'database.dump')),manifest.dumpSha256);
  for(const image of manifest.media){assert.match(image.id,/^[a-f0-9-]{36}$/);const file=path.join(payload,'media',image.id);assert.equal(await fileHash(file),image.sha256);assert.equal((await stat(file)).size,image.bytes);}
  const list=(await command(process.env.PG_RESTORE??'pg_restore',['--list',path.join(payload,'database.dump')])).split('\n').filter(line=>! / SCHEMA - public /.test(line)).join('\n');
  const listFile=path.join(temporary,'restore.list');await writeFile(listFile,list,{mode:0o600});
  await command(process.env.PG_RESTORE??'pg_restore',['--use-list='+listFile,'--single-transaction','--exit-on-error','--no-owner','--no-acl','--dbname='+decodeURIComponent(url.pathname.slice(1)),path.join(payload,'database.dump')],pgEnvironment(url));
  const actual=await fingerprints(db);
  const mismatch=[...new Set([...Object.keys(actual),...Object.keys(manifest.tables)])].filter(table=>JSON.stringify(actual[table])!==JSON.stringify(manifest.tables[table]));
  assert.equal(mismatch.length,0,`Restored table verification failed: ${mismatch.join(', ')}`);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM pg_constraint WHERE connamespace=\'public\'::regnamespace AND NOT convalidated')).rows[0].n,0);
  console.log(JSON.stringify({status:'restore_verified',key,createdAt:manifest.createdAt,tables:Object.keys(manifest.tables).length,images:manifest.media.length,rowChecksums:'all_match',productionChanged:false}));
}finally{await db.end();storage.client.destroy();await rm(temporary,{recursive:true,force:true});}
