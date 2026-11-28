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
  {clip:'greeting',match:/merhaba|selam|nasılsın|günaydın|iyi akşamlar/,text:'Selam, ben Tokyo. Antrenmanlar, branşlar ya da kayıt hakkında neyi merak ediyorsun?'},
];
const fallbackReply={clip:'fallback',text:'Bu konuda kesin bilgi veremem. İstersen dersleri, branşları ya da kayıt işlemlerini sorabilirsin.'};
function reply(question){
  return faqReplies.find(item=>item.match.test(question))||fallbackReply;
}

const tokyo=document.querySelector('#assistant');
const projection=document.querySelector('#tokyo-projection');
const talk=document.querySelector('#tokyo-talk');
const stop=document.querySelector('#tokyo-stop');
const status=document.querySelector('#status');
const answerText=document.querySelector('#tokyo-answer');
const heardText=document.querySelector('#tokyo-heard');
const microphone=new TokyoMicrophone();
const output=new TokyoAudioOutput(microphone);
const idleMessage='Türkçe konuşmak için mikrofona dokunun.';
let conversation=null;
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
  const action=recording?'Soruyu bitir':'Konuş';
  talk.textContent=action;
  talk.disabled=waiting;
  projection.disabled=waiting;
  projection.setAttribute('aria-label',recording?action:'Tokyo ile konuş');
  stop.hidden=state==='idle';
}

function end(message=idleMessage){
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
  const repeat=/^(bir daha|tekrar)( söyle| söyler misin)?[.!?]*$/u.test(question);
  const response=repeat&&session.lastReply?session.lastReply:reply(question);
  session.lastReply=response;
  answerText.textContent=response.text;
  update('speaking','Tokyo konuşuyor…');
  try{
    await playClip(response.clip);
  }catch{
    if(current(session))end('Yanıt sesi oynatılamadı. Tekrar deneyebilirsiniz.');
    return;
  }
  if(current(session))void listen(session);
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

function activate(){
  if(!tokyo.open)return;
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
  lastTap=-Infinity;
  update('idle',idleMessage);
  answerText.textContent=faqReplies.find(item=>item.clip==='greeting').text;
  // Opening is synchronous. Play the existing Turkish male greeting in the
  // opening gesture, independently of ASR; a talk tap can interrupt it.
  void playClip('greeting').catch(()=>{
    if(tokyo.open&&!conversation)status.textContent='Karşılama sesi oynatılamadı. Konuş düğmesi kullanılabilir.';
  });
  void getRecognizer().catch(()=>{});
});
projection.addEventListener('click',activate);
talk.addEventListener('click',activate);
stop.addEventListener('click',()=>end('Görüşme sona erdi.'));
tokyo.addEventListener('close',()=>{
  clearTimeout(hiddenTimer);
  lastTap=-Infinity;
  end();
  answerText.textContent='';
  heardText.textContent='';
});
window.addEventListener('pagehide',()=>end());
document.addEventListener('visibilitychange',()=>{
  clearTimeout(hiddenTimer);
  if(document.hidden&&conversation&&tokyo.dataset.state==='listening'){
    const session=conversation;
    hiddenTimer=setTimeout(()=>{if(document.hidden&&current(session)&&tokyo.dataset.state==='listening')end('Görüşme duraklatıldı. Tekrar konuşabilirsiniz.');},5000);
  }
});
