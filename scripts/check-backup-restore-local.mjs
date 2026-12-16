import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
if(!['127.0.0.1','localhost'].includes(process.env.DB_HOST??''))throw new Error('Only the local isolated test server is allowed');
const db=new pg.Client({host:process.env.DB_HOST,port:Number(process.env.DB_PORT),database:process.env.DB_NAME,user:process.env.DB_USER,password:process.env.DB_PASS});
const name='sevenk_restore_'+randomUUID().replaceAll('-','');
const credentials=JSON.parse(await readFile('.local-preview/backup-credentials.json','utf8'));
const target=new URL('postgresql://127.0.0.1');target.port=process.env.DB_PORT;target.username=process.env.DB_USER;target.password=process.env.DB_PASS;target.pathname='/'+name;
await db.connect();let created=false;
try{
  await db.query(`CREATE DATABASE "${name}"`);created=true;
  process.env.RESTORE_DATABASE_URL=target.href;process.env.BACKUP_ENCRYPTION_KEY=credentials.encryptionKey;
  process.env.PG_RESTORE='/opt/homebrew/opt/libpq/bin/pg_restore';
  await import('../ops/backups/restore-test.mjs');
}finally{if(created)await db.query(`DROP DATABASE "${name}" WITH (FORCE)`);await db.end();}
