// Public, user-authorized site knowledge; no personal records or unverified club titles.
export const CLUB = Object.freeze({
  name: 'Tokyo Dövüş Okulu Spor Kulübü',
  designer: 'Hamdi Hacı Ali',
  contact: 'Müslüm Daşdelen',
  phone: '+90 541 960 98 10',
  address: 'Karşıyaka, Göztepe Mahallesi, Fedai Mustafa Sokak No: 3/A, Şehitkamil / Gaziantep',
  branches: ['Karate','Kick Boks','Kung Fu','Taekwondo','Savunma Eğitimi','Kondisyon','Sayokan']
});
export const KNOWLEDGE = 'Web sitesinin tasarımcısı Hamdi Hacı Ali’dir. Site tasarımı ve teknik geliştirme çalışmasını yapan kişidir; kulübün sahibi olduğu söylenmemelidir. Müslüm Daşdelen kulübün iletişim kişisidir; kulüp sahibi, başantrenör unvanı, diğer antrenörlerin adları ve lisans bilgileri teyit edilmemiştir. Kulüp: '+CLUB.name+'. Adres: '+CLUB.address+'. İletişim ve WhatsApp: '+CLUB.phone+'. Kayıt yalnızca WhatsApp üzerinden; ücretler, saatler, yaş grupları, ekipman koşulları, deneme dersi, müsabaka ve sertifika bilgileri kulüpten teyit edilir. Branşlar: '+CLUB.branches.join(', ')+'. Sporlar hakkında genel bilgi verebilirsin; kulübe özgü olmayan bilgileri genel olarak nitele. Sağlık veya yaralanma tanısı verme; riskli dövüş önerileri verme.';
export function normalize(q){return String(q).toLocaleLowerCase('tr-TR').normalize('NFD').replace(/\p{M}/gu,'').replace(/ı/g,'i').replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();}
const direct=[
 [/hamdi|site.*(kim|tasarla|yap|kur|gelistir|kod)|web.*(kim|tasarla|yap|gelistir)|tasarimci|yazilimci|seni kim (yap|gelistir)/,'Bu web sitesinin tasarımı ve teknik geliştirmesi Hamdi Hacı Ali tarafından yapıldı.'],
 [/muslum|dasdelen|antrenor|hoca|egitmen|kulub.*sahib|okul.*sahib|yonetici|kulub.*kurucu/,'Kulübün iletişim kişisi Müslüm Daşdelen. Kulübün sahibi ve antrenörlerin resmî unvanları konusunda teyitli bilgim yok; bunları Müslüm Bey’e WhatsApp üzerinden sorabilirsin.'],
 [/karate.*(nedir|nasil|fark|fayda)|^karate$/,'Karate genel olarak duruş, denge, vuruş teknikleri, koordinasyon ve öz disiplin üzerine çalışan bir savaş sanatıdır. Tokyo’da karate eğitimi bulunur.'],
 [/(kick|kik)\s*boks.*(nedir|nasil|fark|fayda)|^kick boks$/,'Kick boks genel olarak el ve ayak vuruşlarını, ayak çalışmasını ve kondisyonu bir araya getirir. Tokyo’da kick boks branşı bulunur.'],
 [/kung\s*fu.*(nedir|nasil|fark|fayda)|^kung fu$/,'Kung fu, farklı Çin savaş sanatlarını kapsayan genel bir addır. Koordinasyon, teknik, denge ve disiplin geliştirmeyi amaçlar. Tokyo’da kung fu eğitimi vardır.'],
 [/tekvando|taekwondo/,'Tekvando genel olarak ayak teknikleri, hareketlilik, denge ve kontrollü vuruşlarıyla bilinen bir Kore savaş sanatıdır. Tokyo’da bu branş bulunur.'],
 [/sayokan/,'Sayokan bir Türk savaş sanatıdır. Genel olarak teknik, disiplin ve kontrollü savunma çalışmalarına odaklanır. Tokyo’da Sayokan branşı vardır.'],
 [/ilk (ders|antrenman)|yeni basla|hic spor|tecrube|deneyim/,'Yeni başlıyorsan önce temel hareketleri, ısınmayı ve güvenli tekniği öğrenmek iyi bir başlangıçtır. Sana uygun grup ve başlangıç koşullarını kulüple görüşebilirsin.'],
 [/kadin|erkek|cocuk|yas sinir|yasinda|yetiskin/,'Yaş grupları, kadın ve erkek öğrenciler için mevcut dersler ve uygunluk koşulları kulüp tarafından belirlenir. WhatsApp üzerinden yaşını belirtmeden önce hangi grupların açık olduğunu sorabilirsin.'],
 [/eldiven|ekipman|kiyafet|ne giy|yanimda|malzeme/,'Genel olarak rahat spor kıyafeti, su ve branşa uygun koruyucu ekipman gerekir. İlk dersten önce kulübün ekipman listesini WhatsApp üzerinden teyit etmeni öneririm.'],
 [/lisans|sertifika|kusak|sinav|turnuva|musabaka|yarisma/,'Lisans, kuşak sınavı, müsabaka ve sertifika süreçleri branşa ve kulübün güncel programına göre değişir. Kesin bilgi için Müslüm Daşdelen ile görüşebilirsin.'],
 [/disiplin|fayda|kondisyon|dayaniklilik|esneklik/,'Düzenli, uygun seviyede yapılan antrenman koordinasyon, kondisyon, denge ve disiplin gelişimini destekleyebilir. Branş ve yoğunluğu antrenörünle birlikte seçmen iyi olur.'],
 [/whatsapp|telefon|iletisim|numara/,'Tokyo Spor Okulu’na WhatsApp üzerinden '+CLUB.phone+' numarasıyla ulaşabilirsin. İletişim kişisi Müslüm Daşdelen.'],
 [/adres|nerede|konum|nasil giderim/,'Tokyo Spor Okulu, '+CLUB.address+' adresinde. Sitedeki Konum bağlantısıyla haritayı açabilirsin.'],
 [/ucret|fiyat|aidat|kac para|ne kadar/,'Güncel ücret ve varsa deneme dersi koşullarını kulüp belirler. WhatsApp üzerinden doğrudan sorabilirsin.'],
 [/ders saat|program|ne zaman|hangi gun/,'Ders günleri ve saatleri için güncel bilgiyi kulüpten alabilirsin.'],
 [/kayit|basvur|uye|deneme/,'Kayıt başvurusu yalnızca WhatsApp üzerinden yapılır. Branşını seçip kulüple görüşebilirsin. Kesin kayıt kulübün onayına bağlıdır.'],
 [/brans|hangi spor|hangi ders|sporlar/,'Tokyo’da '+CLUB.branches.join(', ')+' branşları bulunur. İstersen bunlardan birini ayrıntılı anlatabilirim.'],
 [/sen kimsin|adin ne|ne yapabilirsin/,'Ben Tokyo Spor Okulu’nun Türkçe sesli asistanıyım. Kulüp, web sitesi, tasarımcı, iletişim, spor branşları ve kayıt hakkında bilgi verebilirim.'],
 [/tesekkur|sag ol/,'Rica ederim. Başka bir konuda da yardımcı olabilirim.'],
 [/^merhaba$|^selam$|nasilsin|gunaydin|iyi aksamlar/,'Merhaba, ben Tokyo. Kulüp veya spor branşları hakkında neyi merak ediyorsun?']
];
export function localAnswer(question){const q=normalize(question);return direct.find(([r])=>r.test(q))?.[1]||null;}
export function identityAnswer(question){const q=normalize(question);return direct.slice(0,2).find(([r])=>r.test(q))?.[1]||null;}
