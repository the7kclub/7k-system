import {createCipheriv,createDecipheriv,createHmac,createHash,randomBytes,timingSafeEqual} from 'node:crypto';
import {getCookie} from '@tanstack/react-start/server';
import {db} from './db';
import {requireUser} from './session';
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
const key=()=>{if(!process.env.RACE_MFA_KEY)throw new Error('Админы баталгаажуулалтын тохиргоо шаардлагатай / Admin verification is not configured.');return createHash('sha256').update(process.env.RACE_MFA_KEY).digest();};
export function seal(s:string){const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key(),iv);c.setAAD(Buffer.from('7k/race-mfa/v1'));return (()=>{const data=Buffer.concat([c.update(s,'utf8'),c.final()]);return [iv,c.getAuthTag(),data].map(b=>b.toString('base64url')).join('.');})();}
export function unseal(s:string){const [iv,tag,data]=s.split('.').map(s=>Buffer.from(s,'base64url'));const d=createDecipheriv('aes-256-gcm',key(),iv);d.setAAD(Buffer.from('7k/race-mfa/v1'));d.setAuthTag(tag);return Buffer.concat([d.update(data),d.final()]).toString('utf8');}
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32(b:Buffer){let v=0,bits=0,out='';for(const n of b){v=(v<<8)|n;bits+=8;while(bits>=5){out+=alphabet[(v>>>(bits-5))&31];bits-=5;}}if(bits)out+=alphabet[(v<<(5-bits))&31];return out;}
function bytes(s:string){let v=0,bits=0;const out=[];for(const c of s){const n=alphabet.indexOf(c);if(n<0)throw new Error('invalid base32');v=(v<<5)|n;bits+=5;if(bits>=8){bits-=8;out.push((v>>>bits)&255);}}return Buffer.from(out);}
export function totp(secret:string,step:number){const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(step));const digest=createHmac('sha1',bytes(secret)).update(counter).digest(),offset=digest[19]&15;return String((digest.readUInt32BE(offset)&0x7fffffff)%1000000).padStart(6,'0');}
const sessionHash=()=>hash(getCookie('session')??'');
export async function assurance(userId:number){const s=await db()('sessions').where({token_hash:sessionHash(),user_id:userId}).first('race_mfa_at','expires_at');return !!s&&new Date(s.expires_at).getTime()>Date.now()&&s.race_mfa_at&&Date.now()-new Date(s.race_mfa_at).getTime()<5*60000;}
export async function requireRaceAdmin(){const u=await requireUser();if(u.role!=='admin')throw new Error('Эрх хүрэхгүй / Administrator required.');if(!await assurance(u.id))throw new Error('Баталгаажуулагч аппын шинэ код шаардлагатай / Fresh authenticator verification required.');return u;}
export async function status(userId:number){const r=await db()('race_mfa').where({user_id:userId}).first('verified');const s=await db()('sessions').where({user_id:userId,token_hash:sessionHash()}).first('race_mfa_at');return {verified:!!await assurance(userId),enrolled:!!r?.verified,configured:!!process.env.RACE_MFA_KEY,expiresAt:s?.race_mfa_at?new Date(s.race_mfa_at).getTime()+5*60000:null};}
export async function enroll(userId:number,password:string){
 const {checkPassword}=await import('./password');const u=await db()('users').where({id:userId}).first('password_hash');if(!u||!await checkPassword(password,u.password_hash))throw new Error('Нууц үг буруу / Incorrect password.');
 const secret=await db().transaction(async trx=>{const r=await trx('race_mfa').where({user_id:userId}).forUpdate().first();if(r?.verified)throw new Error('Баталгаажуулагч холбогдсон / Already enrolled.');const value=base32(randomBytes(20));await trx('race_mfa').insert({user_id:userId,secret_ciphertext:seal(value)}).onConflict('user_id').merge({secret_ciphertext:seal(value),updated_at:new Date()});return value;});
 const uri=`otpauth://totp/${encodeURIComponent('7K Race Calendar')}?secret=${secret}&issuer=7K&digits=6&period=30`;
 return {qr:await (await import('qrcode')).toDataURL(uri,{width:240,margin:2})};
}
export async function verify(userId:number,code:string){
 const valid=await db().transaction(async trx=>{
  const r=await trx('race_mfa').where({user_id:userId}).forUpdate().first();if(!r||r.locked_until&&new Date(r.locked_until).getTime()>Date.now())return false;
  if(!r.verified&&Date.now()-new Date(r.updated_at).getTime()>10*60000)return false;
  const step=Math.floor(Date.now()/30000),secret=unseal(r.secret_ciphertext);
  const match=[step-1,step,step+1].find(s=>s>Number(r.last_step)&&timingSafeEqual(Buffer.from(totp(secret,s)),Buffer.from(code)));
  if(match===undefined){const failures=r.failures+1;await trx('race_mfa').where({user_id:userId}).update({failures,locked_until:failures>=5?new Date(Date.now()+5*60000):null});return false;}
  await trx('race_mfa').where({user_id:userId}).update({verified:true,last_step:match,failures:0,locked_until:null});
  await trx('sessions').where({user_id:userId,token_hash:sessionHash()}).update({race_mfa_at:new Date()});
  await trx('race_audit').insert({actor_id:userId,action:'admin_verified',target:'authenticator'});return true;
 });
 if(!valid)throw new Error('Код буруу, хэрэглэгдсэн эсвэл түр түгжигдсэн / Invalid, used or temporarily locked code.');return {ok:true};
}
