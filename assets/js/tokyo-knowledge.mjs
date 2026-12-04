// Public, user-authorized site knowledge; no personal records or unverified club titles.
export const CLUB = Object.freeze({
  name: 'Tokyo Dövüş Okulu Spor Kulübü',
  phone: '+90 546 769 58 53',
  address: 'Karşıyaka, Göztepe Mahallesi, Fedai Mustafa Sokak No: 3/A, Şehitkamil / Gaziantep',
  branches: ['Karate','Kick Boks','Kung Fu','Taekwondo','Savunma Eğitimi','Kondisyon','Sayokan']
});
export const KNOWLEDGE = 'Kişisel isimleri, eski iletişim bilgilerini ve teyit edilmemiş unvanları paylaşma; iletişim için yalnızca güncel kulüp numarasını kullan. Kulüp: '+CLUB.name+'. Adres: '+CLUB.address+'. İletişim ve WhatsApp: '+CLUB.phone+'. Kayıt yalnızca WhatsApp üzerinden; ücretler, saatler, yaş grupları, ekipman koşulları, deneme dersi, müsabaka ve sertifika bilgileri kulüpten teyit edilir. Branşlar: '+CLUB.branches.join(', ')+'. Sporlar hakkında genel bilgi verebilirsin; kulübe özgü olmayan bilgileri genel olarak nitele. Sağlık veya yaralanma tanısı verme; riskli dövüş önerileri verme. Şube sorularında uygun ayrıntıyı ver: karate duruş ve öz disiplin; kick boks el-ayak vuruşu ve kondisyon; kung fu koordinasyon ve teknik; taekwondo kontrollü ayak teknikleri ve denge; Sayokan ise disiplin ve kontrollü savunma üzerine çalışır. Bunlar branşların genel özellikleridir. Bir branş seçemeyen kişiye hedefine ve deneyimine göre seçenekleri kısaca karşılaştır, uygun yaş grubunu veya seansı kulüpten teyit etmesini söyle. İlk ziyaret için sitedeki Konum bağlantısını, başvuru için Kayıt bölümündeki WhatsApp bağlantısını tarif edebilirsin. Ziyaretçi program, deneme dersi, ücret, yaş grubu veya ekipman sorarsa doğrulanmamış ayrıntı verme ve kulübe hangi ayrıntıyı sorması gerektiğini kısaca açıkla. Galeri bölümünde kulübün TikTok bağlantısı bulunur. Türkçe takip sorularına önceki yanıta dayanarak cevap ver.';
export function normalize(q){return String(q).toLocaleLowerCase('tr-TR').normalize('NFD').replace(/\p{M}/gu,'').replace(/ı/g,'i').replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();}
const branchTopics = [
  [/\bkarate\w*/, 'Karate', 'Teknik, denge ve disiplin'],
  [/\b(?:kick|kik|k)\s*bo(?:ks|x|xing)\w*/, 'Kick Boks', 'Temel vuruşlar ve kondisyon'],
  [/\b(?:kung\s*fu|kumfu|kun\s*fu)\w*/, 'Kung Fu', 'Hareket, koordinasyon ve teknik'],
  [/\b(?:tae\s*kwon\s*do|tek\s*vando|tek\s*wondo)\w*/, 'Taekwondo', 'Ayak teknikleri ve esneklik'],
  [/\b(?:oz\s*)?savunma\w*/, 'Savunma Eğitimi', 'Güvenli, kontrollü savunma becerileri'],
  [/\b(?:kondisyon|fit\s*ness?)\w*/, 'Kondisyon', 'Dayanıklılık ve fiziksel gelişim'],
  [/\bsayo\s*kan\w*/, 'Sayokan', 'Türk savaş sanatı; teknik ve disiplin odaklı eğitim'],
];

export function matchBranches(question) {
  const q = normalize(question);
  return branchTopics.filter(([pattern]) => pattern.test(q)).map(([, branch]) => branch);
}

export function branchAnswer(question) {
  const names = matchBranches(question);
  if (!names.length) return null;
  const details = branchTopics.filter(([, name]) => names.includes(name))
    .map(([, name, desc]) => name + ': ' + desc + '.');
  return 'Tokyo Spor Okulu’nda ' + names.join(' ve ') + ' eğitimi bulunur. ' + details.join(' ');
}

export function cleanTranscript(transcript) {
  const words = transcript.replace(/\s+/g, ' ').trim().split(' ');
  const keys = words.map(normalize);
  for (let length = Math.floor(words.length / 2); length >= 2; length--) {
    if (words.length % length === 0 && keys.every((word, index) => word === keys[index % length])) {
      return words.slice(0, length).join(' ');
    }
  }
  return words.filter((_, index) => !index || keys[index] !== keys[index - 1]).join(' ');
}

const direct=[
 [/site.*(kim|tasarla|yap|kur|gelistir|kod)|web.*(kim|tasarla|yap|gelistir)|tasarimci|yazilimci|seni kim (yap|gelistir)/,'Web sitesinin tasarım ve geliştirme ekibinin kişisel isimleri paylaşılmıyor.'],
 [/antrenor|hoca|egitmen|kulub.*sahib|okul.*sahib|yonetici|kulub.*kurucu/,'Kulübün sahibi ve antrenörlerin resmî unvanları konusunda teyitli bilgim yok. Kulübe WhatsApp üzerinden ulaşabilirsin.'],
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
export function localAnswer(question){const q=normalize(question);const logistics=/\b(?:ucret|fiyat|aidat|kac para|ders saat|program|ne zaman|hangi gun|ekipman|eldiven|yas sinir|yasinda|yas grubu|kayit|basvur)\b/.test(q);return identityAnswer(question)||(!logistics&&branchAnswer(question))||direct.find(([r])=>r.test(q))?.[1]||branchAnswer(question);}
export function identityAnswer(question){
 const q=normalize(question);
 const site=/\b(?:web|internet|site\w*|sayfa\w*|domain|alan adi)\b/.test(q);
 const owner=/sahib\w*|kime ait|kimin|sahip\w*/.test(q);
 const design=/tasarla|tasarim|gelistir|yazilim|kodla|kim yap|kim kur|kim hazirla/.test(q);
 if(site&&owner&&design)return 'Web sitesinin sahibi ve tasarımcısının kişisel isimleri paylaşılmıyor.';
 if(site&&owner)return 'Web sitesinin sahibinin kişisel ismi paylaşılmıyor.';
 return direct.slice(0,2).find(([r])=>r.test(q))?.[1]||null;
}
