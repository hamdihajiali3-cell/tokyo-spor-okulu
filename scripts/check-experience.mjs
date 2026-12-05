import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
const [html,site,worker]=await Promise.all(['index.html','assets/js/site.js','worker/index.js'].map(read));
assert.doesNotMatch(html,/data-assistant|id="assistant"|assistant\.js|Tokyo Rehberi|BİLGİ REHBERİ/);
assert.doesNotMatch(site,/assistant|OpeningChime/);
assert.doesNotMatch(worker,/generativelanguage|env\.AI\.run/);
assert.match(worker,/410/);
console.log('Assistant-free site checks passed');