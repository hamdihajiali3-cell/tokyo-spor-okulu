import assert from 'node:assert/strict';import {test} from 'node:test';import {cleanTranscript,identityAnswer,localAnswer,KNOWLEDGE,CLUB} from '../assets/js/tokyo-knowledge.mjs';
test('personal names are not disclosed',()=>{for(const q of ['Siteyi kim tasarladı?','Bu web sitesini kim yaptı?','Web sitesinin sahibi kim?','Bu site kimin?','İnternet sitesi kime ait?','Web sitesinin sahibi ve tasarımcısı kim?'])assert.match(identityAnswer(q),/paylaşılmıyor/);});
test('unverified club title not invented',()=>{for(const q of ['Antrenör kim?','Kulübün sahibi kim?'])assert.match(identityAnswer(q),/teyitli bilgim yok/);});
test('broader local sports knowledge',()=>{for(const q of ['Karate nedir','Taekwondo nedir','İlk ders','Eldiven gerekli mi','Kuşak sınavı'])assert.ok(localAnswer(q));});
test('current public contact only',()=>{assert.equal(CLUB.phone,'+90 546 769 58 53');assert.ok(KNOWLEDGE.includes(CLUB.phone));for(const q of ['WhatsApp','Telefon','İletişim'])assert.ok(localAnswer(q).includes(CLUB.phone));assert.equal('contact' in CLUB,false);assert.equal('websiteOwner' in CLUB,false);assert.equal('designer' in CLUB,false);});

test('all seven verified school branches get distinct answers, including common ASR variants', () => {
  const cases = [
    ['Karate hakkında bilgi', 'Karate', 'denge'],
    ['Kik box nasıl bir branş?', 'Kick Boks', 'Temel vuruşlar'],
    ['Kumfu nedir?', 'Kung Fu', 'koordinasyon'],
    ['Tek vando eğitimi var mı?', 'Taekwondo', 'esneklik'],
    ['Sayo kan nedir?', 'Sayokan', 'disiplin'],
    ['Öz savunma dersi var mı?', 'Savunma Eğitimi', 'kontrollü savunma'],
    ['Fitnes hakkında bilgi', 'Kondisyon', 'Dayanıklılık'],
  ];
  for (const [q, branch, fact] of cases) {
    const answer = localAnswer(q);
    assert.ok(answer?.includes(branch), q);
    assert.ok(answer.includes(fact), q);
  }
  assert.match(localAnswer('Taekwondo ücret ne kadar?'), /ücret/);
});

test('ASR cleanup removes repeated complete phrases and stuttered tokens', () => {
  assert.equal(cleanTranscript('Kayıt olmak istiyorum. kayıt olmak istiyorum'), 'Kayıt olmak istiyorum.');
  assert.equal(cleanTranscript('karate karate nedir'), 'karate nedir');
  assert.equal(cleanTranscript('kick boks ve karate'), 'kick boks ve karate');
});
