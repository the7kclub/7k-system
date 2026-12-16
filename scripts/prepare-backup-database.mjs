import pg from 'pg';
import {randomBytes} from 'node:crypto';
import {access,writeFile} from 'node:fs/promises';
const output='.local-preview/backup-credentials.json';
try{await access(output);throw new Error('Backup credentials already exist; reuse them');}catch(e){if(e.code!=='ENOENT')throw e;}
const url=new URL(process.env.NEON_DATABASE_URL??'');if(!url.hostname.endsWith('.neon.tech')||url.hostname.includes('-pooler.'))throw new Error('Expected direct Neon connection');url.searchParams.set('sslmode','verify-full');
const db=new pg.Client({connectionString:url.href});const role='sevenk_backup',password=randomBytes(36).toString('base64url');
const quote=value=>'"'+value.replaceAll('"','""')+'"';
await db.connect();
try{
  await db.query('BEGIN');
  if((await db.query('SELECT 1 FROM pg_roles WHERE rolname=$1',[role])).rowCount)throw new Error('Backup role already exists; do not rotate it automatically');
  const owner=(await db.query('SELECT current_user AS name')).rows[0].name;
  await db.query(`CREATE ROLE ${role} LOGIN PASSWORD '${password}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION`);
  await db.query(`GRANT CONNECT ON DATABASE ${quote(decodeURIComponent(url.pathname.slice(1)))} TO ${role}`);
  await db.query(`GRANT USAGE ON SCHEMA public TO ${role}`);
  await db.query(`GRANT SELECT ON ALL TABLES IN SCHEMA public TO ${role}`);
  await db.query(`GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO ${role}`);
  await db.query(`ALTER DEFAULT PRIVILEGES FOR ROLE ${quote(owner)} IN SCHEMA public GRANT SELECT ON TABLES TO ${role}`);
  await db.query(`ALTER DEFAULT PRIVILEGES FOR ROLE ${quote(owner)} IN SCHEMA public GRANT SELECT ON SEQUENCES TO ${role}`);
  await db.query(`ALTER ROLE ${role} SET default_transaction_read_only=on`);
  url.username=role;url.password=password;
  await writeFile(output,JSON.stringify({databaseUrl:url.href,encryptionKey:randomBytes(32).toString('hex')})+'\n',{mode:0o600,flag:'wx'});
  await db.query('COMMIT');console.log(JSON.stringify({role,readOnly:true,futureOwnerTablesReadable:true,credentialsSaved:true}));
}catch(e){await db.query('ROLLBACK');throw e;}finally{await db.end();}
