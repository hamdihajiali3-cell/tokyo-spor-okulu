import { CLUB, normalize } from './tokyo-knowledge.mjs';

const branches = [
  [/\bkarate\w*/, 'Karate'],
  [/\b(?:kick|kik)\s*boks\w*/, 'Kick Boks'],
  [/\b(?:kung\s*fu|kumfu)\w*/, 'Kung Fu'],
  [/\b(?:taekwondo|tekvando|tekwondo)\w*/, 'Taekwondo'],
  [/\bsavunma\w*/, 'Savunma Eğitimi'],
  [/\bkondisyon\w*/, 'Kondisyon'],
  [/\bsayokan\w*/, 'Sayokan'],
];

export function visitorRoute(question) {
  const text = normalize(question);
  if (/\b(?:istemiyorum|gerek yok|iptal et|acma|acmayin|acmamani)\b/.test(text)) return null;
  const asksToOpen = /\b(?:ac\b|acin\b|acar misin|acabilir misin|git\w*|gotur\w*|yonlendir\w*|goster\w*)\b/.test(text);
  const matches = branches.filter(([pattern]) => pattern.test(text));
  const wantsRegistration = /\b(?:kayit\w*|kaydi|basvur\w*|uye olmak|yazilmak|yazilayim)\b/.test(text);
  const wantsBranchCard = asksToOpen && matches.length > 0;
  if (wantsRegistration || wantsBranchCard) {

    if (matches.length !== 1 || /\b(?:formu|sayfasi|sayfasini|bolumu|bolumunu)\b/.test(text)) {
      return {href:'#kayit', label:'Kayıt bölümünü aç'};
    }
    const [, branch] = matches[0];
    const message = 'Merhaba, Tokyo Spor Okulu ' + branch + ' branşına kayıt olmak istiyorum. Kayıt koşulları ve ders programı hakkında bilgi alabilir miyim?';
    const whatsapp = new URL('https://wa.me/' + CLUB.phone.replace(/\D/g, ''));
    whatsapp.searchParams.set('text', message);
    return {branch, href:whatsapp.href, label:branch + ' · WhatsApp kaydı'};
  }
  if (/\b(?:adres\w*|konum\w*|harita\w*|nerede\w*|neresi|nasil giderim|nasil gelirim|nasil ulasirim|yol tarifi)\b/.test(text)) {
    const maps = new URL('https://www.google.com/maps/search/');
    maps.searchParams.set('api','1');
    maps.searchParams.set('query',CLUB.address);
    return {href:maps.href, label:'Haritada aç'};
  }

  if (asksToOpen && /\b(?:tik\s*tok|tiktok)\w*\b/.test(text)) {
    return {href:'https://www.tiktok.com/@tokyo.spor.okulu', label:'TikTok’u aç'};
  }
  if (/\bwhats\s*app\w*\b/.test(text) && /\b(?:ac\w*|git\w*|yonlendir\w*|ulas\w*|mesaj|yaz\w*|iletisim)\b/.test(text)) {
    return {href:'https://wa.me/' + CLUB.phone.replace(/\D/g, ''), label:'WhatsApp’ı aç'};
  }
  return null;
}

const destinationCommands = Object.freeze({
  registration: 'Kaydı aç',
  maps: 'Konumu aç',
  whatsapp: 'WhatsApp’ı aç',
  tiktok: 'TikTok’u aç',
});

export function visitorRouteFromAction(args) {
  const destination = args?.destination;
  if (typeof destination !== 'string') return null;
  if (destination === 'branch') {
    const branch = CLUB.branches.find(name => normalize(name) === normalize(args.branch ?? ''));
    return visitorRoute(branch ? branch + ' için kayıt olmak istiyorum' : 'Kaydı aç');
  }
  return Object.hasOwn(destinationCommands, destination) ? visitorRoute(destinationCommands[destination]) : null;
}