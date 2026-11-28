import {TokyoMicrophone} from './tokyo-microphone.mjs?v=17';
import {transcribe} from '../asr/recognizer.mjs?v=17';
const model=document.querySelector('#model'),mic=document.querySelector('#mic'),finish=document.querySelector('#finish'),result=document.querySelector('#result');
const microphone=new TokyoMicrophone();
let recording=false;
const show=text=>{result.textContent=text;};
function busy(value){model.disabled=value;mic.disabled=value;}
async function knownSamples(){
  const res=await fetch(new URL('../audio/tokyo/greeting.mp3?v=5',import.meta.url));
  if(!res.ok)throw new Error('MP3 HTTP '+res.status);
  const ctx=new OfflineAudioContext(1,16000,16000);
  const decoded=await ctx.decodeAudioData(await res.arrayBuffer());
  return decoded.getChannelData(0).slice();
}
function stats(samples){let peak=0,energy=0;for(const x of samples){peak=Math.max(peak,Math.abs(x));energy+=x*x;}return 'Süre: '+(samples.length/16000).toFixed(2)+' s; tepe: '+peak.toFixed(4)+'; RMS: '+Math.sqrt(energy/Math.max(1,samples.length)).toFixed(4);}
model.onclick=async()=>{busy(true);try{show('Ses dosyası ve Türkçe model hazırlanıyor…');const samples=await knownSamples();show(stats(samples)+'\nModel çalışıyor…');const text=await transcribe(samples);show(stats(samples)+'\nTanıma: '+(text||'(boş sonuç)'));}catch(e){show('Hata: '+e.message);}finally{busy(false);}};
async function stop(){if(!recording)return;recording=false;finish.disabled=true;try{const samples=await microphone.stop({manual:true});microphone.release();show(stats(samples)+'\nModel çalışıyor…');const text=await transcribe(samples);show(stats(samples)+'\nTanıma: '+(text||'(boş sonuç)'));}catch(e){show('Mikrofon / tanıma hatası: '+e.message);}finally{microphone.release();busy(false);}}
mic.onclick=async()=>{busy(true);try{show('Mikrofon izni bekleniyor…');await microphone.start(()=>void stop());recording=true;finish.disabled=false;show('Dinliyorum… Türkçe konuşun, sonra Bitir düğmesine basın.');}catch(e){show('Mikrofon hatası: '+e.name+' '+e.message);microphone.release();busy(false);}};
finish.onclick=stop;
window.addEventListener('pagehide',()=>microphone.release());
