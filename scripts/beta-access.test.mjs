import {test} from 'node:test';
import assert from 'node:assert/strict';
import {isAdult,betaApproved} from '../worker/beta-access.mjs';
const now=new Date('2026-12-05T12:00:00Z');
test('adult boundary and invalid dates',()=>{
 for(const value of ['2008-12-06','2008-02-30','2027-01-01','',null,'2008-2-1'])assert.equal(isAdult(value,now),false);
 assert.equal(isAdult('2008-12-05',now),true);
 assert.equal(isAdult('1990-01-01',now),true);
});
test('only individually approved credentials pass',async()=>{
 const code='a'.repeat(64);
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code))),b=>b.toString(16).padStart(2,'0')).join('');
 assert.equal(await betaApproved(code,hash),true);
 assert.equal(await betaApproved('b'.repeat(64),hash),false);
 assert.equal(await betaApproved(code,''),false);
 assert.equal(await betaApproved(code,hash+',bad'),false);
});
import worker from '../worker/index.js';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
test('live endpoint rejects unapproved or underage requests and issues only a short-lived provider token for approved adults',async()=>{
 const code='a'.repeat(64);
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code))),b=>b.toString(16).padStart(2,'0')).join('');
 const db=new DatabaseSync(':memory:');
 for(const path of ['0001_initial.sql','0002_live_queue.sql'])db.exec(readFileSync(new URL('../migrations/'+path,import.meta.url),'utf8'));
 const env={LIVE_ENABLED:'true',GEMINI_FREE_TIER_CONFIRMED:'true',GEMINI_API_KEY:'test-server-key',RATE_SECRET:'test-rate-key',BETA_ADULT_HASHES:hash,DB:{prepare(q){return {bind(...args){return {first:async()=>db.prepare(q).get(...args),run:async()=>db.prepare(q).run(...args)}}}}}};
 const origin='https://tokyosporokulu.com.tr';
 const request=(data,cookie='')=>worker.fetch(new Request(origin+'/api/live-token',{method:'POST',headers:{Cookie:cookie,Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(data)}),env);
 const valid={consent:true,noticeAcknowledged:true,termsAccepted:true,language:'tr'};
 const login=(code)=>worker.fetch(new Request(origin+'/api/beta-session',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({code})}),env);
 const original=globalThis.fetch;let calls=0;
 globalThis.fetch=async(url,options)=>{calls++;assert.equal(options.headers['x-goog-api-key'],'test-server-key');const data=JSON.parse(options.body);assert.equal(data.uses,1);assert.ok(Date.parse(data.expireTime)-Date.now()<=180000);assert.ok(Date.parse(data.newSessionExpireTime)-Date.now()<=60000);assert.ok(!options.body.includes(code));return Response.json({name:'auth_tokens/test'});};
 try{
  assert.equal((await request({...valid,birthDate:'2020-01-01'})).status,400);
  assert.equal((await request({...valid,noticeAcknowledged:false})).status,400);
  assert.equal((await request({...valid,termsAccepted:false})).status,400);
  assert.equal((await request({...valid,consent:false})).status,400);
  assert.equal((await request(valid)).status,403);
  assert.equal((await login('b'.repeat(64))).status,403);
  const auth=await login(code);assert.equal(auth.status,200);
  const cookie=auth.headers.get('Set-Cookie').split(';')[0];
  assert.equal(calls,0);
  const response=await request(valid,cookie);assert.equal(response.status,200);
  const body=await response.json();assert.equal(body.token,'auth_tokens/test');assert.equal(body.maxSeconds,120);assert.ok(!JSON.stringify(body).includes('test-server-key'));assert.equal(calls,1);
  assert.match(cookie,/^__Host-tokyo-beta=/);
  assert.equal((await request({...valid,betaCode:undefined},cookie)).status,200);
  assert.equal((await request({...valid,betaCode:undefined},cookie+'0')).status,403);
  env.BETA_ADULT_HASHES='b'.repeat(64);
  assert.equal((await request({...valid,betaCode:undefined},cookie)).status,403);
 }finally{globalThis.fetch=original;db.close();}
});
