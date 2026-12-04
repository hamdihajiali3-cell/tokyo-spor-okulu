import { CLUB, matchBranches, normalize } from './tokyo-knowledge.mjs?v=2';

function registrationLink(branch) {
  const message = branch
    ? 'Merhaba, Tokyo Spor Okulu ' + branch + ' branşına kayıt olmak istiyorum. Kayıt koşulları ve ders programı hakkında bilgi alabilir miyim?'
    : 'Merhaba, Tokyo Spor Okulu kayıt başvurusu hakkında bilgi almak istiyorum.';
  const url = new URL('https://wa.me/' + CLUB.phone.replace(/\D/g, ''));
  url.searchParams.set('text', message);
  return url.href;
}

export function visitorRoute(question) {
  const text = normalize(question);
  if (/\b(?:istemiyorum|gerek yok|iptal et|acma|acmayin|acmamani)\b/.test(text)) return null;
  const asksToOpen = /\b(?:ac\b|acin\b|acar misin|acabilir misin|git\w*|gotur\w*|yonlendir\w*|goster\w*)\b/.test(text);
  const matches = matchBranches(text);
  const wantsRegistration = /\b(?:(?:kayit|kaydi)\w*|kaydol\w*|basvur\w*|uye olmak|yazilmak|yazilayim)\b/.test(text);
  const registrationRequest = wantsRegistration && /\b(?:olmak|olayim|olacagim|istiyorum|yaptir\w*|basvurmak|kaydol\w*|uye olmak|yazilmak|yazilayim|link\w*|baglanti\w*)\b/.test(text);
  if (wantsRegistration || (asksToOpen && matches.length > 0)) {
    const branch = matches.length === 1 ? matches[0] : undefined;
    if (registrationRequest) {
      return {branch, registration: true, href:registrationLink(branch), label:branch ? branch + ' · WhatsApp kaydı' : 'WhatsApp ile kayıt başvurusu'};
    }
    if (branch && asksToOpen) return {branch, href:registrationLink(branch), label:branch + ' · WhatsApp kaydı'};
    if (asksToOpen) return {href:'#kayit', label:'Kayıt bölümünü aç'};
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
  if (destination === 'branch' || (destination === 'registration' && args.branch)) {
    const branch = CLUB.branches.find(name => normalize(name) === normalize(args.branch ?? ''));
    return visitorRoute(branch ? branch + ' için kayıt olmak istiyorum' : 'Kaydı aç');
  }
  return Object.hasOwn(destinationCommands, destination) ? visitorRoute(destinationCommands[destination]) : null;
}