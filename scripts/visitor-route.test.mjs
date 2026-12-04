import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CLUB } from '../assets/js/tokyo-knowledge.mjs';
import { visitorRoute, visitorRouteFromAction } from '../assets/js/tokyo-visitor-route.mjs';

test('Turkish registration routes to the chosen branch card and prepares a WhatsApp message', () => {
  for (const branch of CLUB.branches) {
    const route = visitorRoute(branch + ' için kayıt olmak istiyorum');
    assert.equal(route.branch, branch);
    const url = new URL(route.href);
    assert.equal(url.hostname, 'wa.me');
    assert.match(url.searchParams.get('text'), new RegExp(branch));
  }
  assert.equal(visitorRoute('Kaydı aç').href, '#kayit');
});

test('explicit Turkish navigation opens fixed public destinations', () => {
  assert.equal(visitorRoute('TikTok’u aç').href, 'https://www.tiktok.com/@tokyo.spor.okulu');
  assert.equal(visitorRoute('Tik Tok hesabını göster').href, 'https://www.tiktok.com/@tokyo.spor.okulu');
  for (const request of ['Adresi aç', 'Konumu aç', 'Kulübün konumunu göster']) {
    const maps = new URL(visitorRoute(request).href);
    assert.equal(maps.hostname, 'www.google.com');
    assert.equal(maps.searchParams.get('query'), CLUB.address);
  }
  assert.equal(visitorRoute('Web sitesini aç'), null);
  assert.equal(new URL(visitorRoute('WhatsApp’ı aç').href).hostname, 'wa.me');
  assert.equal(visitorRoute('TikTok hesabınız var mı?'), null);
  assert.equal(visitorRoute('TikTok’u açma'), null);
});

test('each branch card can be opened without saying registration', () => {
  for (const branch of CLUB.branches) {
    assert.equal(visitorRoute(branch + ' kartını aç')?.branch, branch);
  }
  assert.equal(visitorRoute('Karateyi aç')?.branch, 'Karate');
  assert.equal(visitorRoute('Karate kayıt sayfasını aç')?.branch, 'Karate');
  assert.equal(visitorRouteFromAction({destination:'registration',branch:'Karate'})?.branch, 'Karate');
  assert.equal(visitorRoute('Karate hakkında bilgi verir misin?'), null);
});

test('registration requests present a fixed WhatsApp link without forwarding the question', () => {
  for (const input of ['Kayıt olmak istiyorum', 'kayit olmak istiyorum', 'Üye olmak istiyorum', 'Kayıt olmak istiyorum. Deneme kişisel metin']) {
    const route = visitorRoute(input);
    assert.equal(route.registration, true);
    const url = new URL(route.href);
    assert.equal(url.origin, 'https://wa.me');
    assert.equal(url.pathname, '/905467695853');
    assert.doesNotMatch(url.searchParams.get('text'), /kişisel/);
  }
  for (const input of ['Kayıt olmak istemiyorum', 'Kayıt nasıl oluyor?', 'Karate kayıt ücreti nedir?']) {
    assert.equal(visitorRoute(input), null);
  }
});
