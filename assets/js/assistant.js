import {TokyoMicrophone} from './tokyo-microphone.mjs?v=17';
import {TokyoAudioOutput} from './tokyo-audio-output.mjs?v=17';
import {TokyoLive} from './tokyo-live.mjs?v=21';

const faqReplies=[
  {clip:'fees',match:/fiyat|ücret|kaç para|aidat/,text:'Güncel ücretleri WhatsApp’tan kulübe sorabilirsin.'},
  {clip:'schedule',match:/saat|program|ne zaman|ders günü/,text:'Ders saatlerini kulüple teyit edebilirsin. İstersen WhatsApp’tan yaz.'},
  {clip:'address',match:/adres|konum|nerede|neresi/,text:'Gaziantep, Şehitkamil’deyiz. Adresimiz Karşıyaka, Göztepe Mahallesi, Fedai Mustafa Sokak, üç A. Haritayı iletişim bölümünde bulabilirsin.'},
  {clip:'registration',match:/kayıt|başvur|üye|deneme|çocuk|yaş/,text:'Kayıt başvurusu için WhatsApp’tan yazabilirsin. Kulüp sana koşulları ve ders bilgilerini anlatır.'},
  {clip:'contact',match:/telefon|iletişim|whatsapp|tiktok/,text:'Kulübe WhatsApp’tan yazabilir ya da iletişim bölümündeki telefon numarasını arayabilirsin.'},
  {clip:'programs',match:/branş|karate|boks|(?:kick|kik|ki)\s*box|kung\s*fu|kumfu|tae\s*kwondo|tek\s*vando|savunma|kondisyon|sayokan/,text:'Karate, kick boks, kung fu, tekvando ve Sayokan var. Savunma ve kondisyon dersleri de veriyoruz.'},
  {clip:'thanks',match:/teşekkür|sağ\s*ol/,text:'Rica ederim. Başka bir sorun varsa dinliyorum.'},
  {clip:'greeting',match:/merhaba|selam|nasılsın|günaydın|iyi akşamlar/,text:'Selam, ben Tokyo. Antrenmanlar, branşlar ya da kayıt hakkında neyi merak ediyorsun?'},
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
const liveAdult=document.querySelector('#tokyo-live-adult');
const legacyTalk=document.querySelector('#tokyo-legacy-talk');
const textForm=document.querySelector('#tokyo-question-form');
const textQuestion=document.querySelector('#tokyo-question');
const microphone=new TokyoMicrophone();
const output=new TokyoAudioOutput(microphone);
const idleMessage='Canlı konuşmak için onay verip Canlı konuş düğmesine dokunun.';
let live=null;
let conversation=null;
let hiddenTimer;
let lastTap=-Infinity;
let recognizer;
let recognizerReady=false;
let recentHistory=[];


// Registration handoff: never forward the transcript or personal details.
const registrationLink=tokyo.querySelector('a[href^="https://wa.me/"]');
const registrationIntent=value=>/(?:kayıt\s*(?:olmak|olacağım|olabilir|yaptır|başvur)|kaydolmak|üye\s*olmak|başvurmak\s*istiyorum)/u.test(value.toLocaleLowerCase('tr-TR'));
function offerRegistration(value){
  if(!registrationLink||!registrationIntent(value))return false;
  end('WhatsApp kayıt düğmesine dokunarak başvurunuzu kendiniz tamamlayabilirsiniz.');
  answerText.textContent='Kayıt için WhatsApp bağlantısına dokunun. Mesajınızı kontrol edip kendiniz gönderin.';
  registrationLink.href='https://wa.me/905467695853?text='+encodeURIComponent('Merhaba, Tokyo Spor Okulu kayıt başvurusu hakkında bilgi almak istiyorum.');
  registrationLink.focus();
  void playClip('registration').catch(()=>{});
  return true;
}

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
  live?.stop();live=null;
  conversation?.controller?.abort();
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
  session.retried=false;
  heardText.textContent='Duyduğum: '+question;
  if(/^(dur|durdur|görüşmeyi bitir|asistanı kapat)[.!?]*$/u.test(question)){
    end('Görüşme sona erdi.');
    return;
  }
  if(offerRegistration(question))return;
  await respond(session,question,true);
}

async function respond(session,question,voice){
  if(!current(session))return;
  update('thinking','Sorunuzu yanıtlıyorum…');
  if(!cloudConsent.checked){end('Çevrimiçi yanıt için onay kutusunu işaretleyip tekrar sorun.');cloudConsent.focus();return;}
  if(/\d{7,}|@.*\./.test(question.replace(/[\s-]/g,''))){end('Lütfen kişisel bilgi paylaşmadan tekrar sorun.');return;}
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
  lastTap=-Infinity;
  update('idle',idleMessage);
  answerText.textContent=faqReplies.find(item=>item.clip==='greeting').text;
  // Opening is synchronous. Play the existing Turkish male greeting in the
  // opening gesture, independently of ASR; a talk tap can interrupt it.
  void playClip('greeting').catch(()=>{
    if(tokyo.open&&!conversation)status.textContent='Karşılama sesi oynatılamadı. Konuş düğmesi kullanılabilir.';
  });
});
textForm.addEventListener('submit',e=>{
  e.preventDefault();const q=textQuestion.value.trim();if(!q||!tokyo.open)return;
  end();textQuestion.value='';heardText.textContent='Sorunuz: '+q;
  if(offerRegistration(q))return;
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
 if(!liveAdult.checked){status.textContent='Canlı görüşme için 18 yaşında veya daha büyük olduğunuzu doğrulayın.';liveAdult.focus();return;}
 if(!liveConsent.checked){status.textContent='Canlı görüşme için ses aktarımı onayını işaretleyin.';liveConsent.focus();return;}
 output.stop();microphone.release();answerText.textContent='';heardText.textContent='';
 let heard='',reply='',heardDone=false,replyDone=false;
 const session=new TokyoLive({
   state:(state,msg)=>{if(live===session)update(state,msg);},
   heard:(part,finished)=>{if(live!==session)return;if(heardDone){heard='';heardDone=false;}heard+=part;heardDone=finished;heardText.textContent=heard;if(finished&&offerRegistration(heard))return;},
   answer:(part,finished)=>{if(live!==session)return;if(replyDone){reply='';replyDone=false;}reply+=part;replyDone=finished;answerText.textContent=reply;},
   turn:()=>{heardDone=true;replyDone=true;},
   error:code=>{if(live===session)end(liveError(code));}
 });
 live=session;update('connecting','Canlı bağlantı kuruluyor…');
 void session.start().catch(e=>{if(live===session)end(['NotAllowedError','NotFoundError','NotReadableError','SecurityError'].includes(e.name)?microphoneError(e):liveError(e.message));});
}
liveConsent.addEventListener('change',()=>{if(!liveConsent.checked&&live)end('Canlı görüşme kapatıldı.');});
liveAdult.addEventListener('change',()=>{if(!liveAdult.checked&&live)end('Canlı görüşme kapatıldı.');});
cloudConsent.addEventListener('change',()=>{if(!cloudConsent.checked&&conversation)end('Çevrimiçi görüşme kapatıldı.');});
projection.addEventListener('click',()=>{if(conversation)activateLegacy();else activateLive();});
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
