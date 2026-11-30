// Public, user-authorized site knowledge; no personal records or unverified club titles.
export const CLUB = Object.freeze({
  name: 'Tokyo Dövüş Okulu Spor Kulübü',
  phone: '+90 546 769 58 53',
  address: 'Karşıyaka, Göztepe Mahallesi, Fedai Mustafa Sokak No: 3/A, Şehitkamil / Gaziantep',
  branches: ['Karate','Kick Boks','Kung Fu','Taekwondo','Savunma Eğitimi','Kondisyon','Sayokan']
});
export const KNOWLEDGE = 'Kişisel isimleri, eski iletişim bilgilerini ve teyit edilmemiş unvanları paylaşma; iletişim için yalnızca güncel kulüp numarasını kullan. Kulüp: '+CLUB.name+'. Adres: '+CLUB.address+'. İletişim ve WhatsApp: '+CLUB.phone+'. Kayıt yalnızca WhatsApp üzerinden; ücretler, saatler, yaş grupları, ekipman koşulları, deneme dersi, müsabaka ve sertifika bilgileri kulüpten teyit edilir. Branşlar: '+CLUB.branches.join(', ')+'. Sporlar hakkında genel bilgi verebilirsin; kulübe özgü olmayan bilgileri genel olarak nitele. Sağlık veya yaralanma tanısı verme; riskli dövüş önerileri verme. Şube sorularında uygun ayrıntıyı ver: karate duruş ve öz disiplin; kick boks el-ayak vuruşu ve kondisyon; kung fu koordinasyon ve teknik; taekwondo kontrollü ayak teknikleri ve denge; Sayokan ise disiplin ve kontrollü savunma üzerine çalışır. Bunlar branşların genel özellikleridir. Bir branş seçemeyen kişiye hedefine ve deneyimine göre seçenekleri kısaca karşılaştır, uygun yaş grubunu veya seansı kulüpten teyit etmesini söyle. İlk ziyaret için sitedeki Konum bağlantısını, başvuru için Kayıt bölümündeki WhatsApp bağlantısını tarif edebilirsin. Ziyaretçi program, deneme dersi, ücret, yaş grubu veya ekipman sorarsa doğrulanmamış ayrıntı verme ve kulübe hangi ayrıntıyı sorması gerektiğini kısaca açıkla. Galeri bölümünde kulübün TikTok bağlantısı bulunur. Türkçe takip sorularına önceki yanıta dayanarak cevap ver.';
export function normalize(q){return String(q).toLocaleLowerCase('tr-TR').normalize('NFD').replace(/\p{M}/gu,'').replace(/ı/g,'i').replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();}
const direct=[
 [/site.*(kim|tasarla|yap|kur|gelistir|kod)|web.*(kim|tasarla|yap|gelistir)|tasarimci|yazilimci|seni kim (yap|gelistir)/,'Web sitesinin tasarım ve geliştirme ekibinin kişisel isimleri paylaşılmıyor.'],
 [/antrenor|hoca|egitmen|kulub.*sahib|okul.*sahib|yonetici|kulub.*kurucu/,'Kulübün sahibi ve antrenörlerin resmî unvanları konusunda teyitli bilgim yok. Kulübe WhatsApp üzerinden ulaşabilirsin.'],
 [/karate.*(nedir|nasil|fark|fayda)|^karate$/,'Karate genel olarak duruş, denge, vuruş teknikleri, koordinasyon ve öz disiplin üzerine çalışan bir savaş sanatıdır. Tokyo’da karate eğitimi bulunur.'],
 [/(kick|kik)\s*boks.*(nedir|nasil|fark|fayda)|^kick boks$/,'Kick boks genel olarak el ve ayak vuruşlarını, ayak çalışmasını ve kondisyonu bir araya getirir. Tokyo’da kick boks branşı bulunur.'],
 [/kung\s*fu.*(nedir|nasil|fark|fayda)|^kung fu$/,'Kung fu, farklı Çin savaş sanatlarını kapsayan genel bir addır. Koordinasyon, teknik, denge ve disiplin geliştirmeyi amaçlar. Tokyo’da kung fu eğitimi vardır.'],
 [/tekvando|taekwondo/,'Tekvando genel olarak ayak teknikleri, hareketlilik, denge ve kontrollü vuruşlarıyla bilinen bir Kore savaş sanatıdır. Tokyo’da bu branş bulunur.'],
 [/sayokan/,'Sayokan bir Türk savaş sanatıdır. Genel olarak teknik, disiplin ve kontrollü savunma çalışmalarına odaklanır. Tokyo’da Sayokan branşı vardır.'],
 [/ilk (ders|antrenman)|yeni basla|hic spor|tecrube|deneyim/,'Yeni başlıyorsan önce temel hareketleri, ısınmayı ve güvenli tekniği öğrenmek iyi bir başlangıçtır. Sana uygun grup ve başlangıç koşullarını kulüple görüşebilirsin.'],
 [/kadin|erkek|cocuk|yas sinir|yasinda|yetiskin/,'Yaş grupları, kadın ve erkek öğrenciler için mevcut dersler ve uygunluk koşulları kulüp tarafından belirlenir. WhatsApp üzerinden yaşını belirtmeden önce hangi grupların açık olduğunu sorabilirsin.'],
 [/eldiven|ekipman|kiyafet|ne giy|yanimda|malzeme/,'Genel olarak rahat spor kıyafeti, su ve branşa uygun koruyucu ekipman gerekir. İlk dersten önce kulübün ekipman listesini WhatsApp üzerinden teyit etmeni öneririm.'],
 [/lisans|sertifika|kusak|sinav|turnuva|musabaka|yarisma/,'Lisans, kuşak sınavı, müsabaka ve sertifika süreçleri branşa ve kulübün güncel programına göre değişir. Kesin bilgi için kulüple WhatsApp üzerinden görüşebilirsin.'],
 [/disiplin|fayda|kondisyon|dayaniklilik|esneklik/,'Düzenli, uygun seviyede yapılan antrenman koordinasyon, kondisyon, denge ve disiplin gelişimini destekleyebilir. Branş ve yoğunluğu antrenörünle birlikte seçmen iyi olur.'],
 [/whatsapp|telefon|iletisim|numara/,'Tokyo Spor Okulu’na WhatsApp üzerinden '+CLUB.phone+' numarasıyla ulaşabilirsin.'],
 [/adres|nerede|konum|nasil giderim/,'Tokyo Spor Okulu, '+CLUB.address+' adresinde. Sitedeki Konum bağlantısıyla haritayı açabilirsin.'],
 [/ucret|fiyat|aidat|kac para|ne kadar/,'Güncel ücret ve varsa deneme dersi koşullarını kulüp belirler. WhatsApp üzerinden doğrudan sorabilirsin.'],
 [/ders saat|program|ne zaman|hangi gun/,'Ders günleri ve saatleri için güncel bilgiyi kulüpten alabilirsin.'],
 [/kayit|basvur|uye|deneme/,'Kayıt başvurusu yalnızca WhatsApp üzerinden yapılır. Branşını seçip kulüple görüşebilirsin. Kesin kayıt kulübün onayına bağlıdır.'],
 [/brans|hangi spor|hangi ders|sporlar/,'Tokyo’da '+CLUB.branches.join(', ')+' branşları bulunur. İstersen bunlardan birini ayrıntılı anlatabilirim.'],
 [/sen kimsin|adin ne|ne yapabilirsin/,'Ben Tokyo Spor Okulu’nun Türkçe sesli asistanıyım. Kulüp, web sitesi, tasarımcı, iletişim, spor branşları ve kayıt hakkında bilgi verebilirim.'],
 [/tesekkur|sag ol/,'Rica ederim. Başka bir konuda da yardımcı olabilirim.'],
 [/^merhaba$|^selam$|nasilsin|gunaydin|iyi aksamlar/,'Merhaba, ben Tokyo. Kulüp veya spor branşları hakkında neyi merak ediyorsun?']
];
export function localAnswer(question){const q=normalize(question);return identityAnswer(question)||direct.find(([r])=>r.test(q))?.[1]||null;}
export function identityAnswer(question){
 const q=normalize(question);
 const site=/\b(?:web|internet|site\w*|sayfa\w*|domain|alan adi)\b/.test(q);
 const owner=/sahib\w*|kime ait|kimin|sahip\w*/.test(q);
 const design=/tasarla|tasarim|gelistir|yazilim|kodla|kim yap|kim kur|kim hazirla/.test(q);
 if(site&&owner&&design)return 'Web sitesinin sahibi ve tasarımcısının kişisel isimleri paylaşılmıyor.';
 if(site&&owner)return 'Web sitesinin sahibinin kişisel ismi paylaşılmıyor.';
 return direct.slice(0,2).find(([r])=>r.test(q))?.[1]||null;
}
