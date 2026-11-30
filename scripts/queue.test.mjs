import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {enqueue,reserve,release,concurrentLimit,validTicket,WAIT_MS,LEASE_MS,MAX_WAITING} from '../worker/live-queue.mjs';
function db(){const sql=new DatabaseSync(':memory:');sql.exec(readFileSync(new URL('../migrations/0002_live_queue.sql',import.meta.url),'utf8'));return {close:()=>sql.close(),prepare(q){return {bind(...args){return {first:async()=>sql.prepare(q).get(...args)||null,run:async()=>sql.prepare(q).run(...args)}}}}};}
test('five active sessions, next visitors wait in FIFO order; release opens next slot',async()=>{const d=db();try{const now=100000;for(let i=0;i<10;i++)assert.ok(await enqueue(d,'v'+i,now));for(let i=0;i<5;i++)assert.equal((await reserve(d,'v'+i,now,5)).state,'active');assert.deepEqual(await reserve(d,'v6',now,5),{state:'waiting',position:2});await release(d,'v0');assert.deepEqual(await reserve(d,'v6',now,5),{state:'waiting',position:2});assert.equal((await reserve(d,'v5',now,5)).state,'active');assert.equal((await reserve(d,'v5',now,5)).state,'used');assert.equal((await reserve(d,'v6',now,5)).state,'waiting');}finally{d.close();}});
test('expired leases free capacity; expired and cancelled tickets cannot reserve',async()=>{const d=db();try{const now=1000;await enqueue(d,'a',now);await reserve(d,'a',now,1);await enqueue(d,'b',now+LEASE_MS-1);assert.equal((await reserve(d,'b',now+LEASE_MS,1)).state,'active');await enqueue(d,'c',now+LEASE_MS);await release(d,'c');assert.equal((await reserve(d,'c',now+LEASE_MS,1)).state,'expired');await enqueue(d,'e',now+LEASE_MS);assert.equal((await reserve(d,'e',now+LEASE_MS+WAIT_MS,1)).state,'expired');}finally{d.close();}});
test('waiting queue is bounded and invalid ticket is rejected',async()=>{const d=db();try{for(let i=0;i<MAX_WAITING;i++)assert.ok(await enqueue(d,'q'+i,1000));assert.equal(await enqueue(d,'overflow',1000),null);assert.equal(concurrentLimit('5'),5);assert.equal(concurrentLimit('2'),2);assert.equal(concurrentLimit('100'),5);assert.equal(validTicket('abc'),false);assert.ok(validTicket('f3c129e0-12a4-4c67-8b89-112233445566'));}finally{d.close();}});

test('eight configured sessions leave the ninth visitor waiting', async () => {
  const database = db();
  try {
    const now = 1000;
    const limit = concurrentLimit('8');
    assert.equal(limit, 8);
    for (let visitor = 0; visitor < 9; visitor++) {
      assert.ok(await enqueue(database, 'visitor-' + visitor, now));
    }
    for (let visitor = 0; visitor < 8; visitor++) {
      assert.equal((await reserve(database, 'visitor-' + visitor, now, limit)).state, 'active');
    }
    assert.deepEqual(await reserve(database, 'visitor-8', now, limit), {state:'waiting', position:1});
  } finally {
    database.close();
  }
});
