import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
const repo='the7kclub/7k-system';
async function gh(args,input){return new Promise((resolve,reject)=>{
  const child=spawn('gh',args,{stdio:['pipe','pipe','pipe']});let out='',err='';
  child.stdout.on('data',v=>out+=v);child.stderr.on('data',v=>err+=v);child.on('error',reject);
  child.on('close',code=>code===0?resolve(out):reject(new Error(`GitHub setup command failed (exit ${code}); check account permissions`)));
  child.stdin.end(input);
});}
const meta=JSON.parse(await gh(['api',`repos/${repo}`]));
assert(meta.permissions?.admin,'Sign into a repository administrator account before installing backup secrets');
assert.equal(meta.default_branch,'master');
const files=['.github/workflows/database-backup.yml','ops/backups/package.json','ops/backups/pnpm-lock.yaml','ops/backups/common.mjs','ops/backups/crypto.mjs','ops/backups/crypto.test.mjs','ops/backups/backup.mjs','ops/backups/restore-test.mjs','docs/backups.md'];
const secretNames=['BACKUP_DATABASE_URL','BACKUP_ENCRYPTION_KEY','BACKUP_R2_ACCOUNT_ID','BACKUP_R2_BUCKET','BACKUP_R2_ACCESS_KEY_ID','BACKUP_R2_SECRET_ACCESS_KEY'];
const had=JSON.parse(await gh(['secret','list','--repo',repo,'--json','name']));
assert(!had.some(s=>secretNames.includes(s.name)),'Backup secrets already exist; inspect them before replacing any encryption key');
const credentials=JSON.parse(await readFile('.local-preview/backup-credentials.json','utf8'));
const values=[credentials.databaseUrl,credentials.encryptionKey,process.env.R2_ACCOUNT_ID,process.env.R2_BUCKET,process.env.R2_ACCESS_KEY_ID,process.env.R2_SECRET_ACCESS_KEY];
assert(values.every(Boolean),'Missing backup configuration');
for(let n=0;n<secretNames.length;n++)await gh(['secret','set',secretNames[n],'--repo',repo],values[n]);
const temporary=await mkdtemp(path.join(tmpdir(),'sevenk-backup-install-'));
try{
  const head=JSON.parse(await gh(['api',`repos/${repo}/git/ref/heads/master`])).object.sha;
  const base=JSON.parse(await gh(['api',`repos/${repo}/git/commits/${head}`])).tree.sha;
  const tree=[];for(const file of files)tree.push({path:file,mode:'100644',type:'blob',content:await readFile(file,'utf8')});
  const bodyFile=path.join(temporary,'request.json');
  const api=async(endpoint,body,method='POST')=>{await writeFile(bodyFile,JSON.stringify(body),{mode:0o600});return JSON.parse(await gh(['api','--method',method,`repos/${repo}/${endpoint}`,'--input',bodyFile]));};
  const created=await api('git/trees',{base_tree:base,tree});
  const commit=await api('git/commits',{message:'Add encrypted daily backups and isolated restore verification',tree:created.sha,parents:[head]});
  // A normal fast-forward update rejects concurrent branch changes; never force the ref.
  await api('git/refs/heads/master',{sha:commit.sha,force:false},'PATCH');
  await gh(['workflow','run','database-backup.yml','--repo',repo,'--ref','master']);
  console.log(JSON.stringify({repository:repo,commit:commit.sha,secretsInstalled:secretNames.length,workflowDispatched:true}));
}finally{await rm(temporary,{recursive:true,force:true});}
