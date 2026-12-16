import {createCipheriv,createDecipheriv,randomBytes,createHash} from 'node:crypto';
import {createReadStream,createWriteStream} from 'node:fs';
import {open,writeFile,appendFile,stat} from 'node:fs/promises';
import {pipeline} from 'node:stream/promises';
const MAGIC=Buffer.from('7KBKUP01');
function keyOf(value){if(!/^[a-f0-9]{64}$/i.test(value??''))throw new Error('A 256-bit backup encryption key is required');return Buffer.from(value,'hex');}
export async function encryptFile(source,destination,key){
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',keyOf(key),iv);cipher.setAAD(MAGIC);
  await writeFile(destination,Buffer.concat([MAGIC,iv]),{mode:0o600,flag:'wx'});
  await pipeline(createReadStream(source),cipher,createWriteStream(destination,{flags:'a',mode:0o600}));
  await appendFile(destination,cipher.getAuthTag());
}
export async function decryptFile(source,destination,key){
  const size=(await stat(source)).size;if(size<36)throw new Error('Invalid encrypted backup');
  const file=await open(source,'r');const header=Buffer.alloc(20),tag=Buffer.alloc(16);
  try{await file.read(header,0,20,0);await file.read(tag,0,16,size-16);}finally{await file.close();}
  if(!header.subarray(0,8).equals(MAGIC))throw new Error('Unsupported backup format');
  const decipher=createDecipheriv('aes-256-gcm',keyOf(key),header.subarray(8));decipher.setAAD(MAGIC);decipher.setAuthTag(tag);
  await pipeline(createReadStream(source,{start:20,end:size-17}),decipher,createWriteStream(destination,{mode:0o600,flags:'wx'}));
}
export async function fileHash(file){const hash=createHash('sha256');for await(const chunk of createReadStream(file))hash.update(chunk);return hash.digest('hex');}
