import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
const [html,site,assistant,css,base,headers,worker]=await Promise.all(['index.html','assets/js/site.js','assets/js/assistant.js','assets/css/tokyo-assistant.css','assets/css/site.css','_headers','worker/index.js'].map(read));
assert.match(site,/assistant\.showModal\(\);assistant\.dispatchEvent/,'Open synchronously before audio');
assert.match(site,/dialog:not\(#assistant\)/,'No backdrop click closes assistant');
assert.match(css,/height:100dvh;max-height:none/);assert.match(css,/animation:none!important;transition:none!important/);
assert.match(base,/\.shell\{width:100%;max-width:none/);
assert.match(html,/modulepreload[^>]+assistant\.js\?v=22/);
assert.match(html,/script type="module" src="assets\/js\/assistant\.js\?v=22"/);
assert.match(assistant,/void listen\(session\)/);assert.match(assistant,/tokyo-stop-chime/);
assert.match(headers,/\/assets\/asr\/model\/\*/);assert.match(worker,/public, max-age=3600/);
console.log('Tokyo experience static regression checks passed');

const [recognizer,recording]=await Promise.all(['assets/asr/recognizer-worker.mjs','assets/js/tokyo-microphone.mjs'].map(read));
assert.match(recognizer,/modified_beam_search/);assert.match(recognizer,/samples\.subarray\(offset, offset \+ chunkSize\)/);assert.match(recording,/const normalized = Float32Array\.from/);assert.match(html,/id="tokyo-heard"/);
console.log('Voice input and transcript wiring checks passed');

assert.match(assistant,/playClip\('greeting'\)/);assert.match(assistant,/await speakFailure/);assert.match(worker,/audio\/mpeg/);console.log('Voice output and recognition-independent greeting checks passed');

assert.match(assistant,/fetch\('\/api\/assistant'/);assert.doesNotMatch(assistant,/function reply\(/);assert.match(worker,/identityAnswer\(q\)/);assert.match(worker,/voice:'Charon'/);assert.match(html,/tokyo-cloud-consent/);

assert.match(assistant,/new TokyoLive/);assert.match(html,/tokyo-live-consent/);assert.match(worker,/liveConnectConstraints/);

assert.match(worker,/boundedQuota\(env\.LIVE_SESSIONS_PER_IP_HOUR,60,60\)/);
assert.match(worker,/boundedQuota\(env\.LIVE_SESSIONS_PER_DAY,10000,10000\)/);
console.log('Tokyo live application quota defaults verified');

assert.match(worker,/reserve\(env\.DB,ticket,Date\.now\(\),concurrentLimit/);
assert.match(worker,/\/api\/live-release/);
assert.match(assistant,/Beklemeyi iptal et/);
console.log('Tokyo live queue wiring verified');

const ageInput=html.match(/<input\b[^>]*\bid="tokyo-live-adult"[^>]*>/g)||[];
const consentInput=html.match(/<input\b[^>]*\bid="tokyo-live-consent"[^>]*>/g)||[];
assert.equal(ageInput.length,1,'Exactly one independent adult confirmation');
assert.equal(consentInput.length,1,'Exactly one independent audio consent');
for(const input of [...ageInput,...consentInput]){
  assert.match(input,/\btype="checkbox"/);
  assert.doesNotMatch(input,/\schecked(?:\s|=|>)/,'No preselected consent or age confirmation');
}
const liveStart=assistant.slice(assistant.indexOf('function activateLive()'),assistant.indexOf("liveConsent.addEventListener('change'"));
assert.match(liveStart,/if\(!liveAdult\.checked\)[^\n]+return;/);
assert.match(liveStart,/if\(!liveConsent\.checked\)[^\n]+return;/);
assert.ok(liveStart.indexOf('if(!liveAdult.checked)')<liveStart.indexOf('new TokyoLive'));
assert.ok(liveStart.indexOf('if(!liveConsent.checked)')<liveStart.indexOf('new TokyoLive'));
assert.match(assistant,/liveConsent\.addEventListener\('change',\(\)=>\{if\(!liveConsent\.checked&&live\)end\(/);
assert.match(assistant,/liveAdult\.addEventListener\('change',\(\)=>\{if\(!liveAdult\.checked&&live\)end\(/);
assert.match(html,/href="kvkk\.html"/);
console.log('Independent consent and age gates, withdrawal wiring and notice link verified (static checks)');

assert.match(html,/id="registration-privacy"[\s\S]*?<form id="regForm"/);
assert.ok(html.indexOf('id="assistant-privacy"')<html.indexOf('id="tokyo-cloud-consent"'));
assert.match(assistant,/if\(offerRegistration\(question\)\)return;/);
assert.match(assistant,/if\(offerRegistration\(q\)\)return;/);
assert.match(assistant,/if\(finished&&offerRegistration\(heard\)\)return;/);
assert.match(assistant,/registrationLink\.focus\(\)/);
console.log('Registration privacy notice and user-controlled handoff wiring verified');
