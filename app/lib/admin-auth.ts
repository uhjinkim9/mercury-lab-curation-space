import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

const COOKIE_NAME = 'mercury_admin_session';
const encoder = new TextEncoder();

function bytesToBase64Url(bytes: Uint8Array) { return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=',''); }
function base64ToBytes(value: string) { const normalized=value.replaceAll('-','+').replaceAll('_','/'); const raw=atob(normalized.padEnd(Math.ceil(normalized.length/4)*4,'=')); return Uint8Array.from(raw,c=>c.charCodeAt(0)); }
async function hmac(value:string){ const secret=process.env.SESSION_SECRET; if(!secret||secret.length<32) throw new Error('SESSION_SECRET must be at least 32 characters.'); const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']); return bytesToBase64Url(new Uint8Array(await crypto.subtle.sign('HMAC',key,encoder.encode(value)))); }
function safeEqual(a:string,b:string){ if(a.length!==b.length)return false; let diff=0; for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i); return diff===0; }

export async function verifyPassword(password:string){ const encoded=process.env.ADMIN_PASSWORD_HASH; if(!encoded)return false; const [kind,rounds,saltText,hashText]=encoded.split('$'); if(kind!=='pbkdf2'||!rounds||!saltText||!hashText)return false; const key=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits']); const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:base64ToBytes(saltText),iterations:Number(rounds)},key,256); return safeEqual(bytesToBase64Url(new Uint8Array(bits)),hashText); }
export async function createAdminSession(email:string){ const payload=bytesToBase64Url(encoder.encode(JSON.stringify({email,exp:Date.now()+1000*60*60*12}))); const token=`${payload}.${await hmac(payload)}`; const jar=await cookies(); jar.set(COOKIE_NAME,token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',path:'/',maxAge:60*60*12}); }
export async function clearAdminSession(){ const jar=await cookies(); jar.delete(COOKIE_NAME); }
export async function getAdmin(){ try{const token=(await cookies()).get(COOKIE_NAME)?.value;if(!token)return null;const [payload,signature]=token.split('.');if(!payload||!signature||!safeEqual(await hmac(payload),signature))return null;const data=JSON.parse(new TextDecoder().decode(base64ToBytes(payload)));const allowed=process.env.ADMIN_EMAIL?.trim().toLowerCase();if(!allowed||data.email!==allowed||data.exp<Date.now())return null;return {email:data.email as string};}catch{return null} }
export async function requireAdmin(){const admin=await getAdmin();if(!admin)redirect('/admin/login');return admin;}
