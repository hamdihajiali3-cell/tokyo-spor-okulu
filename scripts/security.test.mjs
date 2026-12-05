import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import worker from '../worker/index.js';

const origin = 'https://tokyosporokulu.com.tr';
const token = 'test-only-admin-token-at-least-32-chars';
const env = { ADMIN_TOKEN: token };
const request = (path, options) => worker.fetch(new Request(origin + path, options), env);
const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');

test('admin requests require authorization and sensitive responses prohibit caching', async () => {
  const response = await request('/api/admin/registrations');
  assert.equal(response.status, 401);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
  assert.match(response.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.equal((await request('/api/admin/registrations', {
    headers: { Authorization: 'Bearer ' + token },
  })).status, 503);
});

test('admin writes require the site origin', async () => {
  for (const headers of [{}, { Origin: origin, 'Sec-Fetch-Site': 'cross-site' }]) {
    assert.equal((await request('/api/admin/gallery', {
      method: 'POST', headers: { ...headers, Authorization: 'Bearer ' + token },
    })).status, 403);
  }
  assert.equal((await request('/api/admin/gallery', {
    method: 'POST', headers: { Origin: origin, Authorization: 'Bearer ' + token },
  })).status, 503);
});

test('assistant validates JSON objects and bounds streamed UTF-8 input', async () => {
  const ask = (body, contentType = 'application/json') => request('/api/assistant', {
    method: 'POST', headers: { Origin: origin, 'Content-Type': contentType }, body,
  });
  for (const body of ['null', '[]', '{"question":', JSON.stringify({ question: 'ş'.repeat(9_000) })]) {
    assert.equal((await ask(body)).status, 400);
  }
  const valid = JSON.stringify({ consent: true, question: 'Branşlar nelerdir?' });
  assert.equal((await ask(valid, 'text/plain')).status, 400);
  assert.equal((await ask(valid, 'application/json; charset=utf-8')).status, 503);
});

test('default configuration keeps cloud services and web registrations disabled', async () => {
  const config = await read('wrangler.toml');
  for (const setting of ['AI_ENABLED', 'LIVE_ENABLED', 'TTS_ENABLED']) {
    assert.match(config, new RegExp('^' + setting + ' = "false"$', 'm'));
  }
  const setup = await read('scripts/deploy-tokyo.sh');
  assert.doesNotMatch(setup, /LIVE_ENABLED.*true/);
  const result = await (await request('/api/status')).json();
  for (const key of ['ai', 'live', 'tts', 'registrations']) assert.equal(result[key], false);
  assert.equal((await request('/api/registrations', { method: 'POST' })).status, 410);
});

test('static policy supports Turkish audio without inline scripts or fallback admin credentials', async () => {
  const [headers, index, admin] = await Promise.all(['_headers', 'index.html', 'admin.html'].map(read));
  assert.match(headers, /script-src 'self' 'wasm-unsafe-eval' /);
  assert.match(headers, /media-src 'self' blob:/);
  assert.match(headers, /\/admin\s+Cache-Control: no-store/);
  assert.doesNotMatch(index, /\son(?:load|error)=/);
  assert.match(headers, /wss:\/\/generativelanguage\.googleapis\.com/);
  assert.match(admin, /<input type="password" id="adminKey"/);
  assert.doesNotMatch(admin, /name="key"/);
  for (const [notice, form] of [['admin-access-notice', 'login'], ['admin-gallery-notice', 'galleryForm']]) {
    const index = admin.indexOf('id="' + notice + '"');
    assert.ok(index >= 0 && index < admin.indexOf('id="' + form + '"'));
  }
});

test('health is an uncached liveness check with no dependency bindings', async () => {
  const noBindings = new Proxy({}, { get() { assert.fail('Health read a binding'); } });
  const health = method => worker.fetch(new Request(origin + '/api/health', { method }), noBindings);
  const get = await health('GET');
  assert.equal(get.status, 200);
  assert.equal(get.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await get.json(), { ok: true });
  const head = await health('HEAD');
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
  const post = await health('POST');
  assert.equal(post.status, 405);
  assert.equal(post.headers.get('allow'), 'GET, HEAD');
});

test('privacy info precedes WhatsApp handoff and offline assistant controls', async () => {
  const index = await read('index.html');
  for (const [notice, form] of [
    ['registration-privacy', 'regForm'],
    ['assistant-privacy', 'tokyo-live-permissions'],
  ]) {
    const start = index.indexOf('id="' + notice + '"');
    const end = index.indexOf('id="' + form + '"');
    assert.ok(start >= 0 && end > start);
    assert.ok(index.slice(start, end).includes('href="kvkk.html"'));
  }
  assert.match(index, /id="tokyo-live-consent"/);
  assert.doesNotMatch(index, /id="tokyo-cloud-consent"/);
});

test('branch and assistant registration handoffs explain the transfer separately from the action', async () => {
  const [index, assistant] = await Promise.all([read('index.html'), read('assets/js/assistant.js')]);
  const notice = index.indexOf('id="program-whatsapp-privacy"');
  const link = index.indexOf('id="programLink"');
  assert.ok(notice >= 0 && notice < link);
  assert.match(index, /aria-describedby="program-whatsapp-privacy" id="programLink"/);
  const assistantNotice = assistant.indexOf('answerText.textContent = route.branch');
  assert.ok(assistantNotice >= 0 && assistantNotice < assistant.indexOf('showVisitorRoute(route);'));
});
