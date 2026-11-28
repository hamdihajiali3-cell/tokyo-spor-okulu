import assert from 'node:assert/strict';import {test} from 'node:test';import {identityAnswer,localAnswer} from '../assets/js/tokyo-knowledge.mjs';
test('designer questions',()=>{for(const q of ['Siteyi kim tasarladı?','Bu web sitesini kim yaptı?','Hamdi kim?'])assert.match(identityAnswer(q),/Hamdi Hacı Ali/);});
test('unverified club title not invented',()=>{for(const q of ['Antrenör kim?','Kulübün sahibi kim?','Müslüm Daşdelen kim?']){const a=identityAnswer(q);assert.match(a,/Müslüm Daşdelen/);assert.match(a,/teyitli bilgim yok/);}});
test('broader local sports knowledge',()=>{for(const q of ['Karate nedir','Taekwondo nedir','İlk ders','Eldiven gerekli mi','Kuşak sınavı'])assert.ok(localAnswer(q));});
