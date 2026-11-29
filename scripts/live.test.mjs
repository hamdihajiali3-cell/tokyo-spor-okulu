import assert from 'node:assert/strict';import {test} from 'node:test';import {pcm16,decodePcm,Resampler,TokyoLive} from '../assets/js/tokyo-live.mjs';
test('PCM little endian and signed clipping',()=>{const b=pcm16([-1,0,1]);assert.deepEqual([...b],[0,128,0,0,255,127]);const s=decodePcm(btoa(String.fromCharCode(...b)));assert.equal(s[0],-1);assert.equal(s[1],0);assert.ok(s[2]>.99);});
test('48 kHz to 16 kHz in 100 ms packets',()=>{let packets=[];const r=new Resampler(48000);for(let i=0;i<10;i++)r.push(new Float32Array(4800).fill(.1),x=>packets.push(x));assert.equal(packets.length,10);assert.ok(packets.every(x=>x.length===3200));});
test('44.1 kHz capture keeps packet timing',()=>{let n=0;const r=new Resampler(44100);r.push(new Float32Array(44100),()=>n++);assert.ok(n>=9&&n<=10);});
test('stop is idempotent and closes microphone',()=>{const l=new TokyoLive({});let n=0;l.stream={getTracks:()=>[{stop:()=>n++}]};l.stop();l.stop();assert.equal(n,1);assert.equal(l.closed,true);});
