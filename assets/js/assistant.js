import {TokyoMicrophone} from './tokyo-microphone.mjs';

const faqReplies=[
  {clip:'fees',match:/fiyat|ücret|kaç para|aidat/,text:'Güncel ücretleri WhatsApp’tan kulübe sorabilirsin.'},
  {clip:'schedule',match:/saat|program|ne zaman|ders günü/,text:'Ders saatlerini kulüple teyit edebilirsin. İstersen WhatsApp’tan yaz.'},
  {clip:'address',match:/adres|konum|nerede|neresi/,text:'Gaziantep, Şehitkamil’deyiz. Adresimiz Karşıyaka, Göztepe Mahallesi, Fedai Mustafa Sokak, üç A. Haritayı iletişim bölümünde bulabilirsin.'},
  {clip:'registration',match:/kayıt|başvur|üye|deneme|çocuk|yaş/,text:'Kayıt başvurusu için WhatsApp’tan yazabilirsin. Kulüp sana koşulları ve ders bilgilerini anlatır.'},
  {clip:'contact',match:/telefon|iletişim|whatsapp|tiktok/,text:'Müslüm Daşdelen’e WhatsApp’tan yazabilir ya da telefonla ulaşabilirsin. Numaramız sıfır beş yüz kırk bir, dokuz yüz altmış, doksan sekiz, on.'},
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
const microphone=new TokyoMicrophone();
const idleMessage='Türkçe konuşmak için mikrofona dokunun.';
let conversation=null;
let welcomed=false;
let recognizer;
let recognizerReady=false;

function getRecognizer(){
  if(!recognizer){
    recognizer=import('../asr/recognizer.mjs').then(async engine=>{
      await engine.prepare();
      recognizerReady=true;
      return engine;
    }).catch(error=>{
      recognizer=undefined;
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
  return microphone.play(new URL('../audio/tokyo/'+clip+'.mp3?v=2',import.meta.url));
}

async function answer(session){
  if(!current(session)||tokyo.dataset.state!=='listening')return;
  update('thinking',recognizerReady?'Sorunuzu anlıyorum…':'Türkçe ses tanıma hazırlanıyor…');
  let question;
  try{
    const samples=await microphone.stop();
    if(!current(session))return;
    const engine=await getRecognizer();
    if(!current(session))return;
    question=(await engine.transcribe(samples)).trim().toLocaleLowerCase('tr-TR');
  }catch(error){
    if(!current(session))return;
    end(error.message==='no-speech'?'Ses duyamadım. Tekrar konuşabilirsiniz.':'Ses tanıma açılamadı. Tekrar deneyebilirsiniz.');
    return;
  }
  if(!current(session))return;
  if(!question){
    end('Sorunuzu anlayamadım. Tekrar konuşabilirsiniz.');
    return;
  }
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

async function startConversation(session){
  void getRecognizer().catch(()=>{});
  if(!welcomed){
    welcomed=true;
    update('speaking','Tokyo sizi karşılıyor…');
    try{await playClip('greeting')}catch{}
  }
  if(current(session))void listen(session);
}

function activate(){
  if(!tokyo.open)return;
  if(conversation){
    if(tokyo.dataset.state==='listening')void answer(conversation);
    return;
  }
  openingChime.stop();
  answerText.textContent='';
  conversation={};
  void startConversation(conversation);
}

tokyo.addEventListener('tokyo-open',activate);
projection.addEventListener('click',activate);
talk.addEventListener('click',activate);
stop.addEventListener('click',()=>end('Görüşme sona erdi.'));
tokyo.addEventListener('close',()=>{
  welcomed=false;
  end();
  answerText.textContent='';
});
window.addEventListener('pagehide',()=>end());
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&conversation)end('Görüşme duraklatıldı.');
});
