import {visitorRoute, visitorRouteFromAction} from './tokyo-visitor-route.mjs?v=8';
import {localAnswer, normalize} from './tokyo-knowledge.mjs';
import {TokyoMicrophone} from './tokyo-microphone.mjs?v=17';
import {TokyoAudioOutput} from './tokyo-audio-output.mjs?v=17';
import {TokyoLive} from './tokyo-live.mjs?v=23';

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
const fallbackReply={clip:'fallback',text:'Bu konuda kesin bilgi veremem. İstersen dersleri, branşları ya da kayıt işlemlerini sorabilirsin.'};

const tokyo=document.querySelector('#assistant');
const projection=document.querySelector('#tokyo-projection');
const talk=document.querySelector('#tokyo-talk');
const stop=document.querySelector('#tokyo-stop');
const status=document.querySelector('#status');
const answerText=document.querySelector('#tokyo-answer');
const heardText=document.querySelector('#tokyo-heard');
const cloudConsent=document.querySelector('#tokyo-cloud-consent');
const liveConsent=document.querySelector('#tokyo-live-consent');
const legacyTalk=document.querySelector('#tokyo-legacy-talk');
const voiceOptions = tokyo.querySelector('.tokyo-options');
const routeLink = tokyo.querySelector('.tokyo-visitor-route');

function showVisitorRoute(question) {
  if (!routeLink) return;
  const destination = visitorRoute(question);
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

function openVisitorRoute(question) {
  return openVisitorDestination(visitorRoute(question));
}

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

const loopback = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
const voiceMode = new URLSearchParams(location.search).get('voice');
const localPreview = loopback && (voiceMode === 'local' || (voiceMode !== 'live' && location.port !== '4175'));
if (voiceOptions && !localPreview) cloudConsent.closest('label').hidden = true;
if (localPreview && voiceOptions) {
  talk.hidden = true;
  liveConsent.closest('label').hidden = true;
  cloudConsent.closest('label').lastChild.textContent = ' Yerel önizlemede mikrofon sesimin bu cihazda işlenmesini kabul ediyorum.';
  legacyTalk.textContent = 'Mikrofonu aç';
}
const textForm=document.querySelector('#tokyo-question-form');
const textQuestion=document.querySelector('#tokyo-question');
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
const idleMessage='Canlı konuşmak için onay verip Canlı konuş düğmesine dokunun.';
let live=null;
let conversation=null;
let hiddenTimer;
let routeTimer;
let lastTap=-Infinity;
let recognizer;
let recognizerReady=false;
let recentHistory=[];
let lastLocalPlayback;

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
  const action=live?'Canlı görüşme':recording?'Soruyu bitir':conversation?'Konuş':'Canlı konuş';
  talk.textContent=action;
  talk.disabled=!!live||waiting;
  projection.disabled=!!live||waiting;
  legacyTalk.disabled=!!live||waiting;
  projection.setAttribute('aria-label',recording?action:'Tokyo ile konuş');
  stop.hidden=state==='idle';
  stop.textContent=state==='queued'?'Beklemeyi iptal et':'Durdur';
}

function end(message=idleMessage){
  clearTimeout(routeTimer);
  live?.stop();live=null;
  conversation?.controller?.abort();
  if (localPreview && voiceOptions && globalThis.speechSynthesis?.speaking) speechSynthesis.cancel();
  conversation=null;
  output.stop();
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
    question=(await engine.transcribe(samples)).trim().toLocaleLowerCase('tr-TR');
  }catch(error){
    if(!current(session))return;
    if (localPreview && voiceOptions && error.message === 'no-speech') {
      void listen(session);
      return;
    }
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
  if (localPreview && voiceOptions && isRecentPlayback(question)) {
    void listen(session);
    return;
  }
  session.retried=false;
  heardText.textContent='Duyduğum: '+question;
  if(/^(dur|durdur|görüşmeyi bitir|asistanı kapat)[.!?]*$/u.test(question)){
    end('Görüşme sona erdi.');
    return;
  }
  await respond(session,question,true);
}

function isRecentPlayback(question) {
  if (!lastLocalPlayback || performance.now() - lastLocalPlayback.time > 8500) return false;
  const heard = normalize(question);
  const played = normalize(lastLocalPlayback.text);
  if (heard.split(' ').length < 4) return false;
  return heard === played || played.includes(heard);
}

async function speakLocal(text, reply) {
  const synthesis = globalThis.speechSynthesis;
  const voice = synthesis?.getVoices().find(item => item.localService && /^tr(?:-|$)/i.test(item.lang));
  if (voice && text !== reply.text) {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    await new Promise((resolve, reject) => {
      utterance.onend = resolve;
      utterance.onerror = reject;
      synthesis.speak(utterance);
    });
    return text;
  }
  return await playClip(reply.clip) ? reply.text : null;
}

async function respond(session,question,voice){
  if(!current(session))return;
  update('thinking','Sorunuzu yanıtlıyorum…');
  if(!cloudConsent.checked){end('Çevrimiçi yanıt için onay kutusunu işaretleyip tekrar sorun.');cloudConsent.focus();return;}
  if(/\d{7,}|@.*\./.test(question.replace(/[\s-]/g,''))){end('Lütfen kişisel bilgi paylaşmadan tekrar sorun.');return;}
  if (localPreview && voiceOptions) {
    if (openVisitorRoute(question)) return;
    const reply = faqReplies.find(item => item.match.test(question)) || fallbackReply;
    const text = localAnswer(question) || reply.text;
    answerText.textContent = text;
    update('speaking', 'Tokyo konuşuyor…');
    try {
      if (voice) {
        const played = await speakLocal(text, reply);
        if (played) {
          lastLocalPlayback = { text: played, time: performance.now() };
          await new Promise(resolve => setTimeout(resolve, 320));
        }
      }
    } catch {
      if (current(session)) end('Yanıt sesi oynatılamadı. Tekrar dokunabilirsiniz.');
      return;
    }
    if (current(session)) {
      if (voice) void listen(session);
      else end('Yanıt hazır.');
    }
    return;
  }
  let response;
  try{
    session.controller=new AbortController();
    const timer=setTimeout(()=>session.controller.abort(),45000);
    try{
      const request=await fetch('/api/assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question,history:session.history||[],voice,consent:true}),signal:session.controller.signal});
      if(!request.ok)throw Error(request.status===429?'daily-limit':'online-unavailable');
      const data=await request.json();
      if(typeof data.answer!=='string'||!data.answer.trim()||!['ai','knowledge'].includes(data.source))throw Error('online-unavailable');
      response={text:data.answer,audio:data.audio};
    }finally{clearTimeout(timer);}
  }catch(error){
    if(current(session))end(error.message==='daily-limit'?'Günlük çevrimiçi kullanım sınırına ulaşıldı. Daha sonra tekrar deneyin.':'Çevrimiçi hizmet şu anda kullanılamıyor. Lütfen tekrar deneyin.');
    return;
  }
  if(!current(session))return;
  session.history=[...(session.history||[]),{role:'user',content:question},{role:'assistant',content:response.text}].slice(-4);recentHistory=session.history;
  session.lastReply=response;
  answerText.textContent=response.text;
  update('speaking','Tokyo konuşuyor…');
  if(voice){
    try{
      if(response.audio?.mime==='audio/wav'&&typeof response.audio.data==='string'){
        const bytes=Uint8Array.from(atob(response.audio.data),c=>c.charCodeAt(0));
        const url=URL.createObjectURL(new Blob([bytes],{type:'audio/wav'}));
        try{await output.play(url)}finally{URL.revokeObjectURL(url)}
      }else {if(current(session))status.textContent='Yanıt hazır. Dinamik erkek sesi şu anda kullanılamıyor.';}
    }catch{if(current(session))status.textContent='Yanıt yazılı olarak hazır; ses oynatılamadı.';}
  }
  if(current(session)){
    if(voice&&response.audio)void listen(session);
    else {conversation=null;microphone.release();update('idle',voice?'Yanıt yazılı olarak hazır. Tekrar konuşabilirsiniz.':'Yanıt hazır. Başka soru sorabilirsiniz.');}
  }
}

async function speakFailure(session,message){
  if(!current(session))return;
  update('speaking',message);
  try{await playClip('fallback')}catch{if(current(session)){end(message+' Ses oynatılamadı.');return;}}
  if(current(session))end(message);
}

function startConversation(session){
  // Start within a real user gesture, before awaiting playback.
  void listen(session);
}

function activateLegacy(){
  if(!tokyo.open)return;
  if(!cloudConsent.checked){status.textContent='Çevrimiçi asistanı kullanmak için onay kutusunu işaretleyin.';cloudConsent.focus();return;}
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
  conversation={history:recentHistory};
  void startConversation(conversation);
}

tokyo.addEventListener('tokyo-open',()=>{
  if (voiceOptions) voiceOptions.open = false;
  showVisitorRoute('');
  lastTap=-Infinity;
  update('idle',idleMessage);
  answerText.textContent=faqReplies.find(item=>item.clip==='greeting').text;
  if (localPreview && voiceOptions) {
    lastLocalPlayback = { text: answerText.textContent, time: performance.now() };
    globalThis.speechSynthesis?.getVoices();
  }
  // Opening is synchronous. Play the existing Turkish male greeting in the
  // opening gesture, independently of ASR; a talk tap can interrupt it.
  void playClip('greeting').catch(()=>{
    if(tokyo.open&&!conversation)status.textContent='Karşılama sesi oynatılamadı. Konuş düğmesi kullanılabilir.';
  });
});
textForm.addEventListener('submit',e=>{
  e.preventDefault();const q=textQuestion.value.trim();if(!q||!tokyo.open)return;
  end();textQuestion.value='';heardText.textContent='Sorunuz: '+q;
  conversation={history:recentHistory};void respond(conversation,q,false);
});
function liveError(code){
 if(code==='live-session-limit')return 'Canlı görüşme süresi doldu. Yeniden başlatabilirsiniz.';
 if(code==='pilot-limit')return 'Saatlik veya günlük kullanım sınırına ulaşıldı. Daha sonra deneyin.';
 if(code==='provider-quota')return 'Google canlı ses kapasitesi dolu. Bir süre sonra tekrar deneyin. WhatsApp ile iletişime geçebilirsiniz.';
 if(code==='queue-full'||code==='queue-expired'||code==='queue-ticket-used')return 'Canlı görüşme sırası şu anda dolu veya süresi doldu. Daha sonra tekrar deneyin.';
 if(code==='voice-not-configured')return 'Canlı ses hizmeti sunucuda etkin değil.';
 if(code==='provider-auth'||code==='provider-model')return 'Canlı model veya API erişimi doğrulanamadı.';
 return 'Canlı bağlantı kurulamadı veya kesildi ('+String(code).replace(/[^a-zA-Z0-9-]/g,'').slice(0,60)+'). Soru-cevap seçeneğini kullanabilirsiniz.';
}
function activateLive(){
 if(!tokyo.open||live||conversation)return;
 if(!liveConsent.checked){status.textContent='Canlı görüşme için 18 yaş ve ses aktarımı onayını işaretleyin.';liveConsent.focus();return;}
 output.stop();microphone.release();answerText.textContent='';heardText.textContent='';
 let heard='',reply='',heardDone=false,replyDone=false, pendingRouteText='';
 function routeAfterSpeech() {
   clearTimeout(routeTimer);
   if (live !== session || !pendingRouteText) return;
   const question = pendingRouteText;
   pendingRouteText = '';
   if (openVisitorRoute(question)) heardDone = true;
 }
 const session=new TokyoLive({
   navigate:args=>{
     const route = visitorRouteFromAction(args);
     if (live !== session || !tokyo.open || !route) return false;
     queueMicrotask(() => { if (live === session) openVisitorDestination(route); });
     return true;
   },
   state:(state,msg)=>{if(live===session)update(state,msg);},
   heard:(part, finished) => {
     if (live !== session) return;
     if (heardDone) {
       heard = '';
       heardDone = false;
     }
     heard += part;
     heardText.textContent = heard;
     pendingRouteText = heard;
     clearTimeout(routeTimer);
     if (finished) {
       heardDone = true;
       routeAfterSpeech();
     } else {
       routeTimer = setTimeout(routeAfterSpeech, 900);
     }
   },
   answer:(part,finished)=>{if(live!==session)return;if(replyDone){reply='';replyDone=false;}reply+=part;replyDone=finished;answerText.textContent=reply;},
   turn:() => {
     heardDone = true;
     replyDone = true;
     routeAfterSpeech();
   },
   error:code=>{if(live===session)end(liveError(code));}
 });
 live=session;update('connecting','Canlı bağlantı kuruluyor…');
 void session.start().catch(e=>{if(live===session)end(['NotAllowedError','NotFoundError','NotReadableError','SecurityError'].includes(e.name)?microphoneError(e):liveError(e.message));});
}
liveConsent.addEventListener('change',()=>{if(!liveConsent.checked&&live)end('Canlı görüşme kapatıldı.');});
cloudConsent.addEventListener('change',()=>{if(!cloudConsent.checked&&conversation)end('Çevrimiçi görüşme kapatıldı.');});
projection.addEventListener('click', () => {
  if (conversation) {
    activateLegacy();
    return;
  }
  const consent = localPreview ? cloudConsent : liveConsent;
  if (voiceOptions && !consent.checked) {
    voiceOptions.open = true;

    consent.focus();
    return;
  }
  if (localPreview && voiceOptions) activateLegacy();
  else activateLive();
});
if (voiceOptions) {
  const consent = localPreview ? cloudConsent : liveConsent;
  consent.addEventListener('change', () => {
    if (!consent.checked || !voiceOptions.open) return;
    voiceOptions.open = false;
    projection.focus({ preventScroll: true });
    if (localPreview) activateLegacy();
    else activateLive();
  });
}
talk.addEventListener('click',()=>{if(conversation)activateLegacy();else activateLive();});
legacyTalk.addEventListener('click',activateLegacy);
stop.addEventListener('click',()=>end('Görüşme sona erdi.'));
tokyo.addEventListener('close',()=>{
  clearTimeout(hiddenTimer);
  lastTap=-Infinity;
  end();
  answerText.textContent='';
  heardText.textContent='';
  recentHistory=[];
});
window.addEventListener('pagehide',()=>end());
document.addEventListener('visibilitychange',()=>{
  clearTimeout(hiddenTimer);
  if(document.hidden&&live){end('Canlı görüşme arka planda kapatıldı.');return;}
  if(document.hidden&&conversation&&tokyo.dataset.state==='listening'){
    const session=conversation;
    hiddenTimer=setTimeout(()=>{if(document.hidden&&current(session)&&tokyo.dataset.state==='listening')end('Görüşme duraklatıldı. Tekrar konuşabilirsiniz.');},5000);
  }
});
