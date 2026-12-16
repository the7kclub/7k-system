import {mkdir,mkdtemp,writeFile,rm,stat} from 'node:fs/promises';
import {createReadStream,createWriteStream} from 'node:fs';
import {pipeline} from 'node:stream/promises';
import {randomUUID} from 'node:crypto';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {PutObjectCommand,GetObjectCommand,ListObjectsV2Command,DeleteObjectCommand} from '@aws-sdk/client-s3';
import {database,pgEnvironment,r2,command,fingerprints,OMITTED,PREFIX,backupKey} from './common.mjs';
import {encryptFile,fileHash} from './crypto.mjs';
const temporary=await mkdtemp(path.join(tmpdir(),'sevenk-backup-'));
const {client:db,url}=database(process.env.BACKUP_DATABASE_URL);const storage=r2();
try{
  await mkdir(path.join(temporary,'payload','media'),{recursive:true,mode:0o700});await db.connect();
  await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  const snapshot=(await db.query('SELECT pg_export_snapshot() AS id')).rows[0].id;
  const manifest={format:1,createdAt:new Date().toISOString(),sourceVersion:(await db.query('SHOW server_version')).rows[0].server_version,omitted:OMITTED,tables:await fingerprints(db,OMITTED),media:[]};
  const dump=path.join(temporary,'payload','database.dump');
  await command(process.env.PG_DUMP??'pg_dump',['--format=custom','--no-owner','--no-acl','--schema=public',`--snapshot=${snapshot}`,`--file=${dump}`,...OMITTED.map(t=>`--exclude-table-data=public.${t}`)],pgEnvironment(url));
  const media=(await db.query('SELECT id,storage_path FROM club_media WHERE storage_path IS NOT NULL ORDER BY id')).rows;
  for(const item of media){
    if(!/^[a-f0-9-]{36}$/i.test(item.id))throw new Error('Unexpected media identifier');
    const prefix=`r2:${storage.bucket}/`;
    if(!item.storage_path.startsWith(prefix))throw new Error('A referenced image uses an external provider; back it up before continuing');
    const key=item.storage_path.slice(prefix.length);if(!key.startsWith('members/')||key.split('/').some(v=>v==='..'||v==='.'||!v))throw new Error('Unexpected media object path');
    const file=path.join(temporary,'payload','media',item.id);
    const object=await storage.client.send(new GetObjectCommand({Bucket:storage.bucket,Key:key}));
    if(!object.Body)throw new Error('A referenced image could not be read');
    await pipeline(object.Body,createWriteStream(file,{mode:0o600,flags:'wx'}));
    manifest.media.push({id:item.id,key,sha256:await fileHash(file),bytes:(await stat(file)).size});
  }
  await db.query('COMMIT');
  manifest.dumpSha256=await fileHash(dump);
  await writeFile(path.join(temporary,'payload','manifest.json'),JSON.stringify(manifest),{mode:0o600});
  const archive=path.join(temporary,'package.tar'),encrypted=path.join(temporary,'backup.enc');
  await command('tar',['-cf',archive,'-C',temporary,'payload']);
  await encryptFile(archive,encrypted,process.env.BACKUP_ENCRYPTION_KEY);
  const key=backupKey(PREFIX+manifest.createdAt.replaceAll(':','-')+'-'+randomUUID()+'.enc'),sha=await fileHash(encrypted);
  await storage.client.send(new PutObjectCommand({Bucket:storage.bucket,Key:key,Body:createReadStream(encrypted),ContentLength:(await stat(encrypted)).size,ContentType:'application/octet-stream',IfNoneMatch:'*',Metadata:{sha256:sha,format:'sevenk-aes256gcm-v1'}}));
  // Read back the uploaded bytes before calling this a successful backup or pruning old copies.
  const readback=await storage.client.send(new GetObjectCommand({Bucket:storage.bucket,Key:key}));
  const verified=path.join(temporary,'readback.enc');await pipeline(readback.Body,createWriteStream(verified,{flags:'wx',mode:0o600}));
  if(await fileHash(verified)!==sha)throw new Error('Uploaded backup checksum does not match');
  let continuation;let pruned=0;const cutoff=Date.now()-30*86400000;
  do{
    const page=await storage.client.send(new ListObjectsV2Command({Bucket:storage.bucket,Prefix:PREFIX,ContinuationToken:continuation}));
    for(const object of page.Contents??[]){
      if(object.Key===key||!object.LastModified||object.LastModified.getTime()>=cutoff)continue;
      try{backupKey(object.Key);}catch{continue;}
      await storage.client.send(new DeleteObjectCommand({Bucket:storage.bucket,Key:object.Key}));pruned++;
    }continuation=page.IsTruncated?page.NextContinuationToken:undefined;
  }while(continuation);
  console.log(JSON.stringify({status:'backup_verified',key,tables:Object.keys(manifest.tables).length,images:manifest.media.length,bytes:(await stat(encrypted)).size,retentionDays:30,pruned}));
  if(process.env.GITHUB_OUTPUT)await writeFile(process.env.GITHUB_OUTPUT,`backup_key=${key}\n`,{flag:'a'});
}catch(error){try{await db.query('ROLLBACK');}catch{}throw error;}
finally{await db.end();storage.client.destroy();await rm(temporary,{recursive:true,force:true});}
