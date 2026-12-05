import {streamAnswer} from './tokyo-stream.mjs?v=1';
import {TokyoLive} from './tokyo-live.mjs?v=46';
import {visitorRoute,visitorRouteFromAction} from './tokyo-visitor-route.mjs?v=9';
import {cleanTranscript, localAnswer, normalize} from './tokyo-knowledge.mjs?v=2';
import {TokyoMicrophone} from './tokyo-microphone.mjs?v=17';
import {TokyoAudioOutput} from './tokyo-audio-output.mjs?v=17';

const faqReplies=[
  {clip:'fees',match:/fiyat|ücret|kaç para|aidat/,text:'Güncel ücretleri WhatsApp’tan kulübe sorabilirsin.'},
  {clip:'schedule',match:/saat|program|ne zaman|ders günü/,text:'Ders saatlerini kulüple teyit edebilirsin. İstersen WhatsApp’tan yaz.'},
  {clip:'address',match:/adres|konum|nerede|neresi/,text:'Gaziantep, Şehitkamil’deyiz. Adresimiz Karşıyaka, Göztepe Mahallesi, Fedai Mustafa Sokak, üç A. Haritayı iletişim bölümünde bulabilirsin.'},
  {clip:'registration',match:/kayıt|başvur|üye|deneme|çocuk|yaş/,text:'Kayıt başvurusu için WhatsApp’tan yazabilirsin. Kulüp sana koşulları ve ders bilgilerini anlatır.'},
  {clip:'contact',match:/telefon|iletişim|whatsapp|tiktok/,text:'Kulübe WhatsApp’tan yazabilir ya da iletişim bölümündeki telefon numarasını arayabilirsin.'},
  {clip:'programs',match:/branş|karate|boks|(?:kick|kik|ki)\s*box|kung\s*fu|kumfu|tae\s*kwondo|tek\s*vando|savunma|kondisyon|sayokan/,text:'Karate, kick boks, kung fu, tekvando ve Sayokan var. Savunma ve kondisyon dersleri de veriyoruz.'},
  {clip:'thanks',match:/teşekkür|sağ\s*ol/,text:'Rica ederim. Başka bir sorun varsa dinliyorum.'},
  {clip:'greeting',match:/^(?:merhaba|selam|nasılsın|günaydın|iyi akşamlar)[.!?]*$/,text:'Selam, ben Tokyo. Antrenmanlar, branşlar ya da kayıt hakkında neyi merak ediyorsun?'},
];
const fallbackReply={clip:null,text:'Sorunuzu tam anlayamadım. Biraz daha açık tekrar eder misiniz?'};

const tokyo=document.querySelector('#assistant');
const projection=document.querySelector('#tokyo-projection');
const stop=document.querySelector('#tokyo-stop');
const status=document.querySelector('#status');
const answerText=document.querySelector('#tokyo-answer');
const heardText=document.querySelector('#tokyo-heard');
const voiceOptions = tokyo.querySelector('.tokyo-options');
const routeLink = tokyo.querySelector('.tokyo-visitor-route');

function showVisitorRoute(destination) {
  if (!routeLink) return;
  routeLink.hidden = !destination;
  if (!destination) {
    routeLink.removeAttribute('href');
    return;
  }
  routeLink.href = destination.href;
  routeLink.textContent = destination.label;
  routeLink.target = destination.href.startsWith('#') ? '_self' : '_blank';
}

routeLink?.addEventListener('click', () => tokyo.close());

function openRegistrationCard(route) {
  const button = [...document.querySelectorAll('#cards [data-branch]')]
    .find(item => item.dataset.branch === route.branch);
  if (!button) return false;
  button.click();
  const programLink = document.querySelector('#programLink');
  programLink.href = route.href;
  programLink.textContent = 'WhatsApp ile kayıt başvurusu';
  return true;
}

function showRegistrationChoices() {
  const chooser = document.querySelector('#registration-chooser');
  if (!chooser) return false;
  const choices = chooser.querySelector('.registration-choices');
  if (!choices.childElementCount) {
    for (const card of document.querySelectorAll('#cards [data-branch]')) {
      const branch = card.dataset.branch;
      const option = document.createElement('button');
      option.type = 'button';
      option.className = 'pill';
      option.textContent = branch;
      option.addEventListener('click', () => {
        chooser.close();
        openRegistrationCard(visitorRoute(branch + ' için kayıt olmak istiyorum'));
      });
      choices.append(option);
    }
  }
  chooser.showModal();
  return true;
}

function openVisitorDestination(route) {
  if (!tokyo.open || !routeLink || !route) return false;
  tokyo.close();
  if (route.branch) return openRegistrationCard(route) || showRegistrationChoices();
  if (route.href === '#kayit') return showRegistrationChoices();
  location.assign(route.href);
  return true;
}

const microphone=new TokyoMicrophone();
const voiceAudio = new Audio();
const output = new TokyoAudioOutput(microphone, voiceAudio);
voiceAudio.addEventListener('playing', () => {
  tokyo.dataset.clipPlaying = 'true';
  tokyo.dispatchEvent(new CustomEvent('tokyo-hologram-voice', { detail: voiceAudio }));
});
for (const event of ['pause', 'ended', 'emptied', 'error']) {
  voiceAudio.addEventListener(event, () => { delete tokyo.dataset.clipPlaying; });
}
const idleMessage='Türkçe konuşmak için mikrofona dokunun.';
let conversation=null;
let onlineConsent=false;
let publicAI=false;
let live=null;
const notice=document.querySelector("#tokyo-notice"),terms=document.querySelector("#tokyo-terms"),liveConsent=document.querySelector("#tokyo-live-consent");
let betaRemembered=false;
let liveAvailable=false;
let accessChecked=false;
const modeLabel=document.querySelector('#tokyo-voice-mode');
async function refreshBeta(){
 try{const [r,server]=await Promise.all([fetch("/api/beta-session",{cache:"no-store"}),fetch("/api/status",{cache:"no-store"})]);betaRemembered=r.ok&&(await r.json()).approved===true;const settings=server.ok?await server.json():{};liveAvailable=settings.live===true;publicAI=settings.ai===true;}catch{betaRemembered=false;liveAvailable=false;}
 accessChecked=true;
 modeLabel.textContent=betaRemembered&&liveAvailable?'Canlı ses · Gemini':publicAI?'Sesli asistan · Tokyo AI':'Yerel ses';
 if(!publicAI||betaRemembered||onlineConsent)document.querySelector('#tokyo-public-consent').hidden=true;
 voiceOptions.hidden=!betaRemembered;
 if(!betaRemembered)voiceOptions.open=false;
}
async function openBetaInvite(){
 const match=location.hash.match(/^#beta=([a-f0-9]{64})$/);
 if(match){
  history.replaceState(null,'',location.pathname+location.search);
  try{await fetch('/api/beta-session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:match[1]})});}catch{}
 }
 await refreshBeta();
}
void openBetaInvite();
let hiddenTimer;
let lastTap=-Infinity;
let recognizer;
let recognizerReady=false;

function getRecognizer(){
  if(!recognizer){
    recognizer=import('../asr/recognizer.mjs?v=17').then(async engine=>{
      await engine.prepare();
      recognizerReady=true;
      return engine;
    }).catch(error=>{
      recognizer=undefined;
      recognizerReady=false;
      throw error;
    });
  }
  return recognizer;
}

function update(state,message){
  tokyo.dataset.state=state;
  status.textContent=message;
  const recording=state==='listening';
  const waiting=state!=='idle'&&!recording;
  const action = recording ? 'Soruyu bitir' : 'Konuş';
  projection.disabled = waiting;
  projection.setAttribute('aria-label', action);
  stop.hidden=state==='idle';
}

function end(message=idleMessage){
  if(live){const previous=live;live=null;previous.stop();}
  conversation?.abort?.abort();
  conversation=null;
  output.stop();
  globalThis.speechSynthesis?.cancel();
  microphone.release();
  update('idle',message);
}

function current(session){
  return conversation===session&&tokyo.open;
}

function microphoneError(error){
  if(['NotAllowedError','SecurityError'].includes(error.name)){
    return 'Konuşmak için tarayıcıda mikrofon izni verin.';
  }
  if(['NotFoundError','NotReadableError'].includes(error.name)){
    return 'Mikrofon kullanılamıyor. Mikrofonunuzu kontrol edip tekrar deneyin.';
  }
  return 'Mikrofon açılamadı. Güncel bir tarayıcıyla tekrar deneyin.';
}

async function listen(session){
  showVisitorRoute(null);
  update('connecting','Mikrofon açılıyor…');
  const permissionHint=setTimeout(()=>{
    if(current(session)&&tokyo.dataset.state==='connecting'){
      status.textContent='Mikrofon izni bekleniyor. Tarayıcı sorarsa İzin Ver’i seçin.';
    }
  },3000);
  try{
    await microphone.start(()=>void answer(session));
    if(!current(session))return;
    update('listening','Dinliyorum… Türkçe konuşabilirsiniz.');
    void getRecognizer().catch(()=>{});
  }catch(error){
    if(current(session))end(microphoneError(error));
  }finally{
    clearTimeout(permissionHint);
  }
}

function playClip(clip){
  return output.play(new URL('../audio/tokyo/'+clip+'.mp3?v=5',import.meta.url));
}

async function answer(session, manual=false){
  if(!current(session)||tokyo.dataset.state!=='listening')return;
  update('thinking',recognizerReady?'Sorunuzu anlıyorum…':'Türkçe ses tanıma hazırlanıyor…');
  let question;
  try{
    const samples=await microphone.stop({manual});
    if(!current(session))return;
    const engine=await getRecognizer();
    if(!current(session))return;
    question=cleanTranscript(await engine.transcribe(samples));
  }catch(error){
    if(!current(session))return;
    if(error.message!=='no-speech'){recognizer=undefined;recognizerReady=false;}
    await speakFailure(session,error.message==='no-speech'?'Ses duyamadım. Konuş düğmesine dokunup tekrar deneyin.':'Ses tanıma açılamadı. Konuş düğmesine dokunup tekrar deneyin.');
    return;
  }
  if(!current(session))return;
  if(!question){
    heardText.textContent='';
    await speakFailure(session,'Sesi aldım ancak kelimeleri çözemedim. Türkçe tekrar deneyebilirsiniz.');
    return;
  }
  heardText.textContent='Duyduğum: '+question;
  if(/^(dur|durdur|görüşmeyi bitir|asistanı kapat)[.!?]*$/u.test(question.toLocaleLowerCase('tr-TR'))){
    end('Görüşme sona erdi.');
    return;
  }
  await respond(session,question,true);
}

async function respond(session, question, voice) {
  if (!current(session)) return;
  if (/\d{7,}|@.*\./.test(question.replace(/[\s-]/g,''))) {
    if (voice) await speakFailure(session, 'Lütfen kişisel bilgi paylaşmadan tekrar sorun.');
    else end('Lütfen kişisel bilgi paylaşmadan tekrar sorun.');
    return;
  }
  const route = visitorRoute(question);
  if (route?.registration) {
    end('Mesajı WhatsApp’ta kontrol edip siz gönderin.');
    answerText.textContent = route.branch
      ? 'Seçtiğiniz branş WhatsApp’ta açılan hazır mesaja eklenir. Sesiniz ve yazdığınız soru aktarılmaz. Mesajı siz kontrol edip gönderirsiniz.'
      : 'WhatsApp’ta genel bir başvuru mesajı açılır. Sesiniz ve yazdığınız soru aktarılmaz. Mesajı siz kontrol edip gönderirsiniz.';
    showVisitorRoute(route);
    routeLink?.focus();
    return;
  }
  showVisitorRoute(null);
  if (openVisitorDestination(route)) return;
  const reply = faqReplies.find(item => item.match.test(question.toLocaleLowerCase('tr-TR'))) || fallbackReply;
  const greeting=/^(?:merhaba|meraba|mrhaba|selam|salam|gunaydin|iyi aksamlar)(?:\s+(?:tokyo|nasilsin|naber))?$/.test(normalize(question));
  let detailed = greeting ? faqReplies.find(item=>item.clip==='greeting').text : localAnswer(question);
  if(voice&&publicAI&&onlineConsent&&!greeting){
    update('thinking','Tokyo düşünüyor…');
    let streamed='', pending='', spoken=Promise.resolve();
    session.abort=new AbortController();
    const timer=setTimeout(()=>session.abort.abort(),25000);
    const speech=globalThis.speechSynthesis;
    const localVoice=speech?.getVoices().find(v=>v.localService&&/^tr(?:-|$)/i.test(v.lang));
    const enqueue=fragment=>{
      if(!fragment.trim()||!localVoice)return;
      spoken=spoken.then(()=>new Promise(resolve=>{
        if(!current(session))return resolve();
        update('speaking','Tokyo konuşuyor…');
        const utterance=new SpeechSynthesisUtterance(fragment.trim());
        utterance.voice=localVoice;utterance.lang='tr-TR';
        utterance.onend=resolve;utterance.onerror=resolve;speech.speak(utterance);
      }));
    };
    try{
      const r=await fetch('/api/assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question,consent:true,voice:false,stream:true,history:session.history||[]}),signal:session.abort.signal});
      await streamAnswer(r,part=>{
        if(!current(session))return;
        streamed+=part;pending+=part;
        const chunks=pending.split(/(?<=[.!?])\s+/);
        pending=chunks.pop();
        for(const chunk of chunks)enqueue(chunk);
      });
      enqueue(pending);
      if(streamed.trim()){
        detailed=streamed.trim();
        session.history=[...(session.history||[]),{role:'user',content:question},{role:'assistant',content:detailed.slice(0,500)}].slice(-4);
        await spoken;
        if(localVoice&&current(session)){microphone.release();void listen(session);return;}
      }
    }catch{
      if(streamed.trim()){enqueue(pending);await spoken;if(localVoice&&current(session)){microphone.release();void listen(session);return;}}
    }finally{clearTimeout(timer);}

    if(!current(session))return;
  }
  answerText.textContent = detailed || reply.text;
  const clip = greeting ? 'greeting' : (!detailed || detailed===reply.text ? reply.clip : null);
  if (voice && clip) {
    update('speaking', 'Tokyo konuşuyor…');
    try {
      await playClip(clip);
    } catch {
      if (current(session)) end('Yanıt sesi oynatılamadı. Tekrar dokunabilirsiniz.');
      return;
    }
  }
  if (voice && !clip && current(session)) {
    const speech=globalThis.speechSynthesis;
    const localVoice=speech?.getVoices().find(v=>v.localService&&/^tr(?:-|$)/i.test(v.lang));
    if(localVoice){
      update('speaking','Tokyo konuşuyor…');
      const utterance=new SpeechSynthesisUtterance(detailed || reply.text);utterance.voice=localVoice;utterance.lang='tr-TR';
      await new Promise(resolve=>{utterance.onend=resolve;utterance.onerror=resolve;speech.speak(utterance);});
    }
  }
  if (current(session)) {
    microphone.release();
    if(voice&&!document.hidden){void listen(session);return;}
    conversation = null;
    update('idle', 'Cihazdaki yanıt hazır. Başka soru sorabilirsiniz.');
  }
}

async function speakFailure(session,message){
  if(!current(session))return;
  end(message);
}

function startConversation(session){
  // Start within a real user gesture, before awaiting playback.
  void listen(session);
}

function activateLegacy(){
  if(!tokyo.open||live)return;
  const now=performance.now();
  if(now-lastTap<180)return; // Ignore accidental double taps, never delay first opening.
  lastTap=now;
  if(conversation){
    if(tokyo.dataset.state==='listening')void answer(conversation,true);
    return;
  }
  tokyo.dispatchEvent(new Event('tokyo-stop-chime'));
  output.stop();
  answerText.textContent='';
  heardText.textContent='';
  conversation={};
  void startConversation(conversation);
}

tokyo.addEventListener('tokyo-open',()=>{
  if (voiceOptions) voiceOptions.open = false;
  showVisitorRoute(null);
  lastTap=-Infinity;
  update('idle',idleMessage);
  answerText.textContent=faqReplies.find(item=>item.clip==='greeting').text;
  // Opening is synchronous. Play the existing Turkish male greeting in the
  // opening gesture, independently of ASR; a talk tap can interrupt it.
  void playClip('greeting').catch(()=>{
    if(tokyo.open&&!conversation)status.textContent='Karşılama sesi oynatılamadı. Konuş düğmesi kullanılabilir.';
  });
});
function liveError(code){
 const messages={'provider-quota':'Gemini kotası doldu. Daha sonra tekrar deneyin.','provider-auth':'Gemini bağlantı yetkisi geçersiz.','provider-model':'Gemini modeli veya bağlantı yapılandırması geçersiz.','voice-not-configured':'Sunucuda canlı görüşme etkin değil.','beta-access-required':'Özel davet bağlantınızı tekrar açın.'};
 return messages[code]||'Canlı bağlantı kurulamadı ('+String(code||'unknown').replace(/[^a-z0-9-]/gi,'').slice(0,50)+').';
}
function activatePrimary(){
 if(!tokyo.open||live)return;
 if(!accessChecked){status.textContent='Bağlantı kontrol ediliyor. Biraz sonra tekrar dokunun.';return;}
 if(betaRemembered){
  if(!liveAvailable){status.textContent='Canlı sunucu hazır değil. Yerel yanıta geçilmedi.';void refreshBeta();return;}
  if(!notice.checked||!terms.checked||!liveConsent.checked){voiceOptions.open=true;status.textContent='Canlı görüşme için onayları tamamlayın.';return;}
  activateLive();return;
 }
 activateLegacy();
}
function activateLive(){
 if(!tokyo.open||live)return;
 if(!liveAvailable){status.textContent='Canlı sunucu hazır değil.';void refreshBeta();return;}
 if(!betaRemembered){status.textContent='Kulübün özel davet bağlantısını açın.';void refreshBeta();return;}
 if(!notice.checked||!terms.checked||!liveConsent.checked){voiceOptions.open=true;status.textContent='Gerekli onayları tamamlayın.';return;}
 voiceOptions.open=false;
 end();tokyo.dispatchEvent(new Event('tokyo-stop-chime'));output.stop();
 let heard='',reply='',heardDone=false,replyDone=false;
 const session=new TokyoLive({state:(state,msg)=>{if(live===session){update(state,msg);stop.hidden=false;}},heard:(part,finished)=>{if(live!==session)return;if(heardDone)heard='';heard+=part;heardDone=finished;heardText.textContent=heard;},answer:(part,finished)=>{if(live!==session)return;if(replyDone)reply='';reply+=part;replyDone=finished;answerText.textContent=reply;},turn:()=>{heardDone=true;replyDone=true;},navigate:args=>{const route=visitorRouteFromAction(args);if(!route)return false;showVisitorRoute(route);return true;},error:code=>{if(live===session)end(liveError(code));}}, {noticeAcknowledged:notice.checked,termsAccepted:terms.checked,consent:liveConsent.checked});
 live=session;update('connecting','Canlı bağlantı kuruluyor…');stop.hidden=false;
 void session.start().then(()=>refreshBeta()).catch(error=>{if(live===session)end(liveError(error.message));void refreshBeta();});
}
document.querySelector('#tokyo-live-talk').addEventListener('click',activateLive);
for(const field of [notice,terms,liveConsent])field.addEventListener('change',()=>{if(live)end('Canlı görüşme kapatıldı.');});
projection.addEventListener('click',activatePrimary);
document.querySelector('#tokyo-public-allow').addEventListener('click',()=>{onlineConsent=true;document.querySelector('#tokyo-public-consent').hidden=true;activateLegacy();});
document.querySelector('#tokyo-public-local').addEventListener('click',()=>{onlineConsent=false;document.querySelector('#tokyo-public-consent').hidden=true;activateLegacy();});
stop.addEventListener('click',()=>{
  end('Görüşme sona erdi.');
  heardText.textContent='';
  answerText.textContent='';
});
tokyo.addEventListener('close',()=>{
  clearTimeout(hiddenTimer);
  lastTap=-Infinity;
  onlineConsent=false;
  document.querySelector('#tokyo-public-consent').hidden=true;
  end();
  answerText.textContent='';
  heardText.textContent='';
  notice.checked=false;terms.checked=false;liveConsent.checked=false;
});
window.addEventListener('pagehide',()=>end());
document.addEventListener('visibilitychange',()=>{
  clearTimeout(hiddenTimer);
  if(document.hidden&&live)end("Canlı görüşme kapatıldı.");
  if(document.hidden&&conversation&&tokyo.dataset.state==='listening'){
    const session=conversation;
    hiddenTimer=setTimeout(()=>{if(document.hidden&&current(session)&&tokyo.dataset.state==='listening')end('Görüşme duraklatıldı. Tekrar konuşabilirsiniz.');},5000);
  }
});
