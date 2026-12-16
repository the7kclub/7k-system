import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {randomBytes} from 'node:crypto';
import {encryptFile,decryptFile,fileHash} from './crypto.mjs';
import {database,backupKey,PREFIX} from './common.mjs';
test('authenticated encryption recovers exact bytes and rejects wrong keys and tampering',async()=>{
  const dir=await mkdtemp(path.join(tmpdir(),'sevenk-crypto-test-'));
  try{
    const key=randomBytes(32).toString('hex'),source=path.join(dir,'source');await writeFile(source,randomBytes(131072));
    const encrypted=path.join(dir,'encrypted');await encryptFile(source,encrypted,key);
    const restored=path.join(dir,'restored');await decryptFile(encrypted,restored,key);assert.equal(await fileHash(source),await fileHash(restored));
    await assert.rejects(decryptFile(encrypted,path.join(dir,'wrong-key'),randomBytes(32).toString('hex')));
    const tampered=await readFile(encrypted);tampered[50]^=1;const bad=path.join(dir,'tampered');await writeFile(bad,tampered);
    await assert.rejects(decryptFile(bad,path.join(dir,'bad-output'),key));
  }finally{await rm(dir,{recursive:true,force:true});}
});
test('restore cannot target production and retention cannot target member photo objects',()=>{
  assert.throws(()=>database('postgresql://user:pass@production.neon.tech/neondb',{local:true}));
  assert.throws(()=>backupKey('members/1/medal/photo.webp'));
  assert.throws(()=>backupKey(PREFIX+'../../member.enc'));
  assert.equal(backupKey(PREFIX+'2026-12-16T05-00-00.000Z-12345678-1234-1234-1234-123456789012.enc').endsWith('.enc'),true);
});
