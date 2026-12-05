// A private, individually issued beta credential is required in addition to self-declared age.
export function isAdult(value, now = new Date()) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  if (!Number.isFinite(+date) || date.toISOString().slice(0,10) !== value || date.getUTCFullYear() < 1900) return false;
  const cutoff = new Date(now);
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 18);
  return value <= cutoff.toISOString().slice(0,10);
}
export async function betaApproved(code, hashes) {
  if (typeof code !== 'string' || !/^[a-f0-9]{64}$/.test(code) || typeof hashes !== 'string') return false;
  const allowed = hashes.split(',').map(s=>s.trim());
  if (!allowed.length || allowed.length > 100 || allowed.some(s=>! /^[a-f0-9]{64}$/.test(s))) return false;
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code)));
  const actual = Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  let match = 0;
  for (const expected of allowed) {
    let diff = 0;
    for (let i=0;i<64;i++) diff |= actual.charCodeAt(i)^expected.charCodeAt(i);
    match |= Number(diff===0);
  }
  return match===1;
}

const hex = bytes => Array.from(new Uint8Array(bytes), b=>b.toString(16).padStart(2,'0')).join('');
async function sessionKey(secret) {
 return crypto.subtle.importKey('raw',new TextEncoder().encode('tokyo-beta-session-v1:'+secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
}
export async function issueBetaSession(code,secret){
 const hash=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code)));
 const expiry=Math.floor(Date.now()/1000)+86400;
 const value=hash+'.'+expiry;
 const signature=hex(await crypto.subtle.sign('HMAC',await sessionKey(secret),new TextEncoder().encode(value)));
 return '__Host-tokyo-beta='+value+'.'+signature+'; Path=/; Max-Age=86400; Secure; HttpOnly; SameSite=Strict';
}
export async function validBetaSession(req,hashes,secret){
 const value=(req.headers.get('Cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('__Host-tokyo-beta='))?.slice(18);
 if(!secret||!value||!/^([a-f0-9]{64})\.(\d{10})\.([a-f0-9]{64})$/.test(value))return false;
 const [hash,expiry,sig]=value.split('.');
 const allowed=(hashes||'').split(',').map(x=>x.trim());
 if(Number(expiry)<=Date.now()/1000||!allowed.includes(hash)||allowed.some(x=>! /^[a-f0-9]{64}$/.test(x)))return false;
 return crypto.subtle.verify('HMAC',await sessionKey(secret),Uint8Array.from(sig.match(/../g),x=>parseInt(x,16)),new TextEncoder().encode(hash+'.'+expiry));
}
