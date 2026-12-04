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
