async function activateVoiceAudio(context, timeout = 2500) {
  let timer;
  try {
    return await Promise.race([
      Promise.resolve(context.resume()).then(() => context.state === 'running', () => false),
      new Promise(resolve => { timer = setTimeout(() => resolve(false), timeout); })
    ]);
  } catch { return false; }
  finally { clearTimeout(timer); }
}

function pcmSamples(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const result = new Float32Array(Math.floor(bytes.byteLength / 2));
  for (let i = 0; i < result.length; i++) result[i] = view.getInt16(i * 2, true) / 32768;
  return result;
}

function failureState(error) {
  if (error.name === 'NotAllowedError') return 'permission';
  if (['pilot-limit', 'provider-quota'].includes(error.message)) return 'quota';
  if (error.message === 'connection-timeout') return 'provider-network';
  return ['unsupported', 'activation-required', 'provider-auth', 'provider-model', 'provider-network'].includes(error.message) ? error.message : 'unavailable';
}

function providerFailure(error) {
  if (error.code === 429 || error.status === 'RESOURCE_EXHAUSTED') return 'provider-quota';
  if ([401, 403].includes(error.code) || ['UNAUTHENTICATED', 'PERMISSION_DENIED'].includes(error.status)) return 'provider-auth';
  if ([400, 404].includes(error.code) || ['INVALID_ARGUMENT', 'NOT_FOUND'].includes(error.status)) return 'provider-model';
  return 'unavailable';
}

class CustomerVoice {
  constructor({ onState, onTranscript, onOrder, matchService }) { this.onState = onState; this.onTranscript = onTranscript; this.onOrder = onOrder; this.matchService = matchService; this.run = 0; this.players = new Set(); this.muted = false; }
  async start(language, { microphone = true } = {}) {
    this.stop(false);
    const run = ++this.run;
    this.active = true; this.muted = false;
    this.outputOnly = !microphone; this.outputTurnComplete = false; this.playedAudio = false;
    this.introPending = microphone; this.introCompleted = false;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext || (microphone && (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode
        || (window.document?.permissionsPolicy || window.document?.featurePolicy)?.allowsFeature?.('microphone') === false))) {
        throw new Error('unsupported');
      }
      this.onState('connecting');
      this.audio = new AudioContext();
      // A modest output lift with a native peak limiter; microphone stays untouched.
      this.voiceOutput = this.audio.createGain();
      this.voiceOutput.gain.value = 1.22;
      this.voiceLimiter = this.audio.createDynamicsCompressor();
      this.voiceLimiter.threshold.value = -12;
      this.voiceLimiter.knee.value = 8;
      this.voiceLimiter.ratio.value = 3;
      this.voiceLimiter.attack.value = 0.004;
      this.voiceLimiter.release.value = 0.16;
      this.voiceOutput.connect(this.voiceLimiter);
      this.voiceLimiter.connect(this.audio.destination);
      const activated = activateVoiceAudio(this.audio);
      if (microphone) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
        if (run !== this.run) { stream.getTracks().forEach(track => track.stop()); return; }
        this.stream = stream;
      }
      if (!(await activated) && this.audio?.state !== 'running' && !(await activateVoiceAudio(this.audio, 6000))) throw new Error('activation-required');
      if (run !== this.run) return;
      const response = await fetch('api/live-token', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ language, adult: true, consent: true }) }).catch(() => { throw new Error('provider-network'); });
      const config = await response.json();
      if (!response.ok) throw new Error(config.error || 'unavailable');
      if (run !== this.run) return;
      if (typeof config.token !== 'string' || !config.token.startsWith('auth_tokens/') || !['v1alpha', 'v1beta'].includes(config.version)) throw new Error('unavailable');
      const socket = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.${config.version}.GenerativeService.BidiGenerateContentConstrained?access_token=${encodeURIComponent(config.token)}`);
      this.socket = socket;
      let discussedService = '';
      const openOrder = service => { this.stop(false); this.onOrder(service); };
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('connection-timeout')), 15000);
        socket.addEventListener('open', () => socket.send(JSON.stringify({ setup: { model: config.model } })));
        socket.addEventListener('message', async event => {
          if (run !== this.run) return;
          try {
            const text = event.data instanceof Blob ? await event.data.text() : event.data instanceof ArrayBuffer ? new TextDecoder().decode(event.data) : event.data;
            if (run !== this.run) return;
            const message = JSON.parse(text);
            if (message.error) { const error = new Error(providerFailure(message.error)); clearTimeout(timer); reject(error); this.stop(false); this.onState(failureState(error)); return; }
            if (message.setupComplete) { clearTimeout(timer); resolve(); return; }
            const content = message.serverContent;
            if (content?.interrupted) this.clearPlayback();
            for (const part of content?.modelTurn?.parts || []) if (part.inlineData?.data && part.inlineData.mimeType?.startsWith('audio/pcm')) this.play(part.inlineData);
            if (content?.outputTranscription?.text) this.onTranscript(content.outputTranscription.text);
            if (content?.turnComplete) {
              this.introCompleted = true;
              if (this.players.size === 0) { this.introPending = false; clearTimeout(this.introReleaseTimer); }
              this.outputTurnComplete = true;
              if (!this.completeOutputTest() && this.players.size === 0) this.onState(this.muted ? 'muted' : 'listening');
            }
          } catch { /* Ignore malformed provider messages; never log audio or token data. */ }
        });
        socket.addEventListener('error', () => { clearTimeout(timer); reject(new Error('provider-network')); if (run === this.run) { this.stop(false); this.onState('provider-network'); } });
        socket.addEventListener('close', event => { clearTimeout(timer); reject(new Error('unavailable')); if (run === this.run) { this.stop(false); this.onState(event.code === 1000 ? 'ended' : event.code === 1006 ? 'provider-network' : 'unavailable'); } });
      });
      if (run !== this.run) return;
      if (microphone) {
        await this.audio.audioWorklet.addModule(new URL('assets/js/microphone.js?v=1', window.location.href).href);
        if (run !== this.run) return;
        this.source = this.audio.createMediaStreamSource(this.stream);
        this.microphone = new AudioWorkletNode(this.audio, 'tokyo-microphone', {processorOptions:{outputRate:16000}});
        this.silence = this.audio.createGain();
        this.silence.gain.value = 0;
        this.microphone.port.onmessage = event => {
          if (!this.active || this.muted || this.introPending || socket.readyState !== WebSocket.OPEN || socket.bufferedAmount > 262144) return;
          const bytes = new Uint8Array(event.data);
          let binary = ''; for (const byte of bytes) binary += String.fromCharCode(byte);
          socket.send(JSON.stringify({ realtimeInput: { audio: { data: btoa(binary), mimeType: 'audio/pcm;rate=16000' } } }));
        };
        this.source.connect(this.microphone); this.microphone.connect(this.silence); this.silence.connect(this.audio.destination);
      }
      this.onState(microphone ? 'connecting' : 'listening');
      if (microphone) this.introReleaseTimer = setTimeout(() => {
        if (run === this.run && this.active && this.introPending) {
          this.introPending = false;
          this.onState('listening');
        }
      }, 10000);
      socket.send(JSON.stringify({ clientContent: { turns: [{ role: 'user', parts: [{ text: language === 'tr' ? 'Merhaba. Kendini Tokyo Spor Okulu yapay zekâ asistanı olarak tanıt ve Türkçe doğal bir sesle nasıl yardımcı olabileceğini sor.' : 'Merhaba, ben Tokyo. Nasıl yardımcı olabilirim?' }] }], turnComplete: true } }));
      this.limit = setTimeout(() => this.stop('limit'), Math.min(microphone ? 180 : 30, config.maxSeconds || 120) * 1000);
    } catch (error) {
      if (run !== this.run) return;
      this.stop(false);
      this.onState(failureState(error));
    }
  }
  play(inline) {
    if (!this.audio || this.audio.state === 'closed') return;
    const decoded = atob(inline.data);
    const bytes = new Uint8Array(decoded.length);
    for (let i = 0; i < decoded.length; i++) bytes[i] = decoded.charCodeAt(i);
    const samples = pcmSamples(bytes);
    const rate = Number(/rate=(\d+)/.exec(inline.mimeType)?.[1]) || 24000;
    const buffer = this.audio.createBuffer(1, samples.length, rate);
    buffer.copyToChannel(samples, 0);
    const player = this.audio.createBufferSource(); player.buffer = buffer; player.connect(this.voiceOutput || this.audio.destination);
    // Hold a tiny playout cushion so network timing variations do not create
    // audible holes between successive streamed PCM chunks.
    const now = this.audio.currentTime;
    const queuedUntil = this.nextAudio || 0;
    const underflow = queuedUntil <= now;
    const start = underflow ? now + 0.17 : Math.max(queuedUntil, now + 0.015);
    this.nextAudio = start + buffer.duration;
    this.players.add(player);
    if (this.players.size === 1) this.onState('speaking');
    player.onended = () => {
      this.players.delete(player); player.disconnect(); this.playedAudio = true;
      if (this.introPending && this.introCompleted && this.players.size === 0) {
        this.introPending = false; clearTimeout(this.introReleaseTimer);
      }
      if (this.active && this.players.size === 0 && !this.introPending && !this.completeOutputTest()) this.onState(this.muted ? 'muted' : 'listening');
    };
    player.start(start);
  }
  completeOutputTest() {
    if (!this.outputOnly || !this.outputTurnComplete || this.players.size) return false;
    this.stop(this.playedAudio ? 'test-complete' : 'unavailable');
    return true;
  }
  clearPlayback() { for (const player of this.players) { player.onended = null; try { player.stop(); } catch {} player.disconnect(); } this.players.clear(); this.nextAudio = 0; }
  mute() {
    if (!this.active || !this.stream) return;
    this.muted = !this.muted;
    this.stream?.getAudioTracks().forEach(track => { track.enabled = !this.muted; });
    if (this.muted && this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } }));
    this.onState(this.muted ? 'muted' : 'listening');
    return this.muted;
  }
  stop(reason = 'ended') {
    this.run++; this.active = false; this.introPending = false; clearTimeout(this.limit); clearTimeout(this.introReleaseTimer); this.clearPlayback();
    if (this.socket) { try { this.socket.close(); } catch {} this.socket = null; }
    this.stream?.getTracks().forEach(track => track.stop()); this.stream = null;
    this.source?.disconnect(); this.microphone?.disconnect(); this.silence?.disconnect();
    this.source = null; this.microphone = null; this.silence = null;
    this.voiceOutput?.disconnect(); this.voiceLimiter?.disconnect();
    this.voiceOutput = null; this.voiceLimiter = null;
    if (this.audio) { this.audio.close().catch(() => {}); this.audio = null; }
    if (reason) this.onState(reason);
  }
}

function reply(t){const s=t.toLocaleLowerCase('tr-TR');if(/fiyat|ücret|kaç para|aidat/.test(s))return 'Elbette. Güncel ücretleri kulübümüzden öğrenebilirsin. WhatsApp üzerinden bize yazman yeterli.';if(/saat|program|ne zaman|ders günü/.test(s))return 'Güncel antrenman saatlerini kulübün teyit etmesi gerekiyor. WhatsApp veya telefon ile bilgi alabilirsiniz.';if(/adres|konum|nerede|neresi/.test(s))return 'Kulüp, Karşıyaka, Göztepe Mahallesi, Fedai Mustafa Sokak No: 3/A, Şehitkamil / Gaziantep adresindedir. İletişim bölümündeki Konum bağlantısını kullanabilirsiniz.';if(/telefon|iletişim|whatsapp|tiktok/.test(s))return 'İletişim: Müslüm Daşdelen. Telefon ve WhatsApp: 0541 960 98 10. TikTok hesabı: @tokyo.spor.okulu.';if(/kayıt|başvur|üye|deneme|çocuk|yaş/.test(s))return 'Çok güzel! Kayıt başvuruları yalnızca WhatsApp üzerinden alınıyor. WhatsApp kayıt düğmesine dokunabilir ya da sıfır beş yüz kırk bir, dokuz yüz altmış, doksan sekiz, on numarasından kulübe ulaşabilirsin.';if(/branş|karate|kick|kung|taekwondo|savunma|kondisyon|sayokan/.test(s))return 'Branşlarımız: Karate, Kick Boks, Kung Fu, Taekwondo, Savunma Eğitimi, Kondisyon ve Sayokan. Güncel ders programı için kulüple iletişime geçebilirsiniz.';if(/merhaba|selam|nasılsın/.test(s))return 'Merhaba! Ben Tokyo. Hoş geldin. Sana antrenmanlar, branşlar veya kayıt hakkında nasıl yardımcı olabilirim?';return 'Bu konuda doğrulanmış bilgim yok. Kulübe 0541 960 98 10 numarasından ulaşabilir veya bana branş, kayıt, saat ve adres hakkında soru sorabilirsiniz.'}
let recognition=null,accepted=false,sequence=0,active=false,pending=null,playing=null,objectUrl=null,voiceNode=null;
const capabilities=Promise.resolve().then(()=>fetch('api/status',{cache:'no-store',signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(2500):undefined})).then(r=>r.ok&&r.headers.get('content-type')?.includes('application/json')?r.json():{}).catch(()=>({}));
function clearAudio(){if(voiceNode){voiceNode.onended=null;try{voiceNode.stop()}catch{}try{voiceNode.disconnect()}catch{}voiceNode=null}if(playing){playing.onended=null;playing.onerror=null;playing.pause();playing.src='';playing=null}if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null}}

const tokyo=$('#assistant'),projection=$('#tokyo-projection'),statusEl=$('#status'),consent=$('#tokyo-consent'),stop=$('#tokyo-stop');
function state(s,m){tokyo.dataset.state=s;statusEl.textContent=m;stop.hidden=s==='idle';projection.setAttribute('aria-label',s==='idle'?'Tokyo ile konuş':'Konuşmayı durdur')}
function stopVoice(){openingChime.stop();if(liveVoice.active)liveVoice.stop(false);sequence++;active=false;if(pending)pending.abort();pending=null;if(recognition){const r=recognition;recognition=null;try{r.abort()}catch{}}clearAudio();if('speechSynthesis'in window)speechSynthesis.cancel();state('idle',"Konuşmak için Tokyo'ya dokun.")}
function bubble(t,c){const e=document.createElement('div');e.className='bubble '+c;e.textContent=t;$('#chatlog').append(e);$('#chatlog').scrollTop=$('#chatlog').scrollHeight}
function finishVoice(id,msg='Tekrar konuşmak için Tokyo’ya dokun.'){if(id!==sequence)return;clearAudio();active=false;state('idle',msg)}
function browserSpeak(answer,id){if(!('speechSynthesis'in window)){finishVoice(id,'Ses desteklenmiyor. Yazılı cevap hazır.');return}const u=new SpeechSynthesisUtterance(answer);u.lang='tr-TR';const voices=speechSynthesis.getVoices().filter(x=>x.lang.toLowerCase().startsWith('tr'));const score=v=>/natural|neural|premium|enhanced/i.test(v.name)?100:/google|microsoft/i.test(v.name)?50:0;voices.sort((a,b)=>score(b)-score(a));if(voices[0])u.voice=voices[0];u.rate=.96;u.pitch=1;u.volume=1;u.onend=()=>finishVoice(id);u.onerror=()=>finishVoice(id,'Ses oynatılamadı. Yazılı cevap hazır.');state('speaking','Tokyo konuşuyor…');speechSynthesis.speak(u)}
async function naturalSpeak(answer,id,caps){if(caps.tts){const c=new AbortController();pending=c;const timer=setTimeout(()=>c.abort(),8000);try{const r=await fetch('api/voice',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:answer.slice(0,1000)}),signal:c.signal});if(!r.ok||!r.headers.get('content-type')?.includes('audio/'))throw Error('voice');const b=await r.blob();if(id!==sequence||!active||!tokyo.open)return;const ctx=openingChime.context;if(ctx&&ctx.state==='running'){try{const decoded=await ctx.decodeAudioData(await b.arrayBuffer());if(id!==sequence||!active||!tokyo.open)return;voiceNode=ctx.createBufferSource();voiceNode.buffer=decoded;voiceNode.connect(ctx.destination);voiceNode.onended=()=>finishVoice(id);state('speaking','Tokyo konuşuyor…');voiceNode.start();return}catch{if(id!==sequence||!active||!tokyo.open)return;clearAudio()}}objectUrl=URL.createObjectURL(b);playing=new Audio(objectUrl);playing.onended=()=>finishVoice(id);playing.onerror=()=>{if(id===sequence){clearAudio();browserSpeak(answer,id)}};state('speaking','Tokyo konuşuyor…');await playing.play();return}catch{if(id!==sequence||!active)return;clearAudio()}finally{clearTimeout(timer);if(pending===c)pending=null}}if(id===sequence&&active&&tokyo.open)browserSpeak(answer,id)}
async function ask(t,voice=false){t=t.trim().slice(0,500);if(!t)return;const id=++sequence;bubble(t,'user');if(voice)state('thinking','Düşünüyorum…');let answer=reply(t);const caps=await capabilities;if(id!==sequence||!tokyo.open)return;
if(caps.ai){const c=new AbortController();if(pending)pending.abort();pending=c;const timer=setTimeout(()=>c.abort(),6500);try{const r=await fetch('api/assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:t}),signal:c.signal});if(r.ok&&r.headers.get('content-type')?.includes('application/json')){const d=await r.json();if(typeof d.answer==='string'&&d.answer.trim())answer=d.answer}}catch{}finally{clearTimeout(timer);if(pending===c)pending=null}}
if(id!==sequence||!tokyo.open)return;bubble(answer,'bot');$('#tokyo-answer').textContent=answer;if(voice&&active)await naturalSpeak(answer,id,caps);else{active=false;state('idle','Tokyo hazır.')}}
function listen(){openingChime.stop();const context=openingChime.context;if(context&&context.state==='suspended')void context.resume().catch(()=>{});const R=window.SpeechRecognition||window.webkitSpeechRecognition;if(!R){state('idle','Bu tarayıcı ses tanımayı desteklemiyor. Yazılı sohbeti kullanın.');$('#tokyo-text').hidden=false;$('#tokyo-text-toggle').setAttribute('aria-expanded','true');return}active=true;const id=++sequence,r=new R();recognition=r;r.lang='tr-TR';r.interimResults=false;r.continuous=false;let got=false;state('listening','Dinliyorum…');r.onresult=e=>{if(id===sequence&&tokyo.open){got=true;recognition=null;ask(e.results[0][0].transcript,true)}};r.onerror=e=>{if(id===sequence){got=true;recognition=null;active=false;const detail=e.error==='not-allowed'?'Mikrofon izni verilmedi. Tarayıcı ayarlarından mikrofonu açın.':e.error==='no-speech'?'Ses algılanmadı. Tekrar Tokyo’ya dokunun.':e.error==='network'?'Ses tanıma bağlantısı kurulamadı. Yazılı sohbeti deneyin.':'Mikrofon kullanılamadı. İzinleri kontrol edin.';state('idle',detail)}};r.onend=()=>{if(recognition===r)recognition=null;if(id===sequence&&!got){active=false;state('idle','Tekrar konuşmak için Tokyo’ya dokun.')}};try{r.start()}catch{recognition=null;active=false;state('idle','Ses tanıma başlatılamadı.')}}

const liveVoice=new CustomerVoice({onState:s=>{if(!tokyo.open)return;const messages={connecting:'Tokyo bağlanıyor…',listening:'Dinliyorum…',speaking:'Tokyo konuşuyor…',ended:'Görüşme sona erdi.',limit:'Görüşme süresi doldu.',permission:'Mikrofon izni verilmedi.',quota:'Sesli görüşme sınırına ulaşıldı. WhatsApp veya yazılı sohbeti kullanabilirsiniz.',unsupported:'Bu tarayıcı canlı sesi desteklemiyor.', 'provider-network':'Canlı ses bağlantısı kurulamadı. Tekrar deneyin.', 'provider-auth':'Canlı ses yetkilendirmesi hazır değil.', 'provider-model':'Canlı ses modeli hazır değil.', 'activation-required':'Ses için Tokyo’ya tekrar dokunun.',unavailable:'Canlı ses şu an kullanılamıyor.'};state(['connecting','listening','speaking','muted'].includes(s)?s:'idle',messages[s]||'Tokyo hazır.');},onTranscript:t=>{$('#tokyo-answer').textContent=t}});
let cachedCaps={},capsReady=false;capabilities.then(c=>{cachedCaps=c;capsReady=true});
function hasTokyoConsent(){try{return sessionStorage.getItem('tokyo-live-consent-v1')==='yes'}catch{return false}}
function startTokyo(){if(!capsReady){state('idle','Ses hizmeti kontrol ediliyor. Biraz sonra Tokyo’ya dokunun.');return}if(cachedCaps.live){void liveVoice.start('tr',{microphone:true})}else{const id=++sequence;active=true;state('speaking','Tokyo konuşuyor…');const greeting='Merhaba! Ben Tokyo, spor okulunun asistanıyım. Sana nasıl yardımcı olabilirim?';$('#tokyo-answer').textContent=greeting;if('speechSynthesis'in window){const u=new SpeechSynthesisUtterance(greeting);u.lang='tr-TR';const v=speechSynthesis.getVoices().filter(v=>v.lang.toLowerCase().startsWith('tr')).sort((a,b)=>Number(/natural|neural|premium/i.test(b.name))-Number(/natural|neural|premium/i.test(a.name)))[0];if(v)u.voice=v;u.rate=.96;u.onend=()=>{if(id===sequence&&tokyo.open)listen()};u.onerror=()=>{if(id===sequence&&tokyo.open)listen()};speechSynthesis.speak(u)}else listen()}}
function requestTokyo(){if(!tokyo.open)return;if(hasTokyoConsent()){accepted=true;startTokyo()}else{consent.hidden=false;$('#tokyo-consent-check').focus()}}
projection.onclick=()=>{if(tokyo.dataset.state!=='idle'){tokyo.close();return}if(!accepted){requestTokyo();return}if(cachedCaps.live)startTokyo();else listen()};const consentCheck=()=>{$('#tokyo-start').disabled=!($('#tokyo-consent-check').checked&&$('#tokyo-adult').checked)};$('#tokyo-consent-check').onchange=consentCheck;$('#tokyo-adult').onchange=consentCheck;$('#tokyo-start').onclick=()=>{if($('#tokyo-start').disabled)return;accepted=true;try{sessionStorage.setItem('tokyo-live-consent-v1','yes')}catch{}consent.hidden=true;startTokyo()};$('#tokyo-cancel').onclick=()=>{consent.hidden=true;projection.focus()};stop.onclick=stopVoice;$('#tokyo-text-toggle').onclick=e=>{const p=$('#tokyo-text');p.hidden=!p.hidden;e.currentTarget.setAttribute('aria-expanded',String(!p.hidden));if(!p.hidden)$('#message').focus()};$('#chatForm').onsubmit=e=>{e.preventDefault();stopVoice();ask($('#message').value);$('#message').value=''};tokyo.addEventListener('close',()=>{stopVoice();consent.hidden=true;accepted=false;$('#tokyo-consent-check').checked=false;$('#tokyo-adult').checked=false;$('#tokyo-start').disabled=true;$('#tokyo-answer').textContent=''});
tokyo.addEventListener('tokyo-open',requestTokyo);window.addEventListener('pagehide',()=>stopVoice());document.addEventListener('visibilitychange',()=>{if(document.hidden&&tokyo.open)stopVoice()});

const stage=tokyo.querySelector('.tokyo-stage');stage.addEventListener('click',e=>{if(!consent.hidden)return;if(!e.target.closest('button,a,input,form,#tokyo-text,#tokyo-answer,#status')&&e.target===stage)tokyo.close()});
