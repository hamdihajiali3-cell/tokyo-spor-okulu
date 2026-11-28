import assert from 'node:assert/strict';
import {test} from 'node:test';
import {TokyoAudioOutput} from '../assets/js/tokyo-audio-output.mjs';
class FakeAudio extends EventTarget {
  pause(){} load(){} removeAttribute(){} play(){return this.reject?Promise.reject(new Error('blocked')):Promise.resolve();}
}
const fixture=()=>{const audio=new FakeAudio();let fallback=0;const output=new TokyoAudioOutput({play:async()=>{fallback++},cancelPlayback(){}},audio);return {audio,output,count:()=>fallback};};
test('native greeting plays even without a microphone or transcript',async()=>{const {audio,output,count}=fixture();const pending=output.play('greeting.mp3');assert.equal(audio.src,'greeting.mp3');audio.dispatchEvent(new Event('ended'));assert.equal(await pending,true);assert.equal(count(),0);});
test('native playback failure uses WebAudio fallback',async()=>{const {audio,output,count}=fixture();audio.reject=true;assert.equal(await output.play('reply.mp3'),true);assert.equal(count(),1);});
test('stop interrupts playback immediately without fallback',async()=>{const {output,count}=fixture();const pending=output.play('greeting.mp3');output.stop();assert.equal(await pending,false);assert.equal(count(),0);});
