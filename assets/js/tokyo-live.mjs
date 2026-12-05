// Bidirectional Gemini Live: 16 kHz PCM microphone, streamed 24 kHz PCM output.
// No long-lived API key is available to the browser.
export function pcm16(samples){
 const bytes=new Uint8Array(samples.length*2),view=new DataView(bytes.buffer);
 for(let i=0;i<samples.length;i++){const x=Math.max(-1,Math.min(1,samples[i]));view.setInt16(i*2,Math.round(x*(x<0?32768:32767)),true);}
 return bytes;
}
export function decodePcm(data){
 const raw=atob(data),bytes=Uint8Array.from(raw,c=>c.charCodeAt(0)),view=new DataView(bytes.buffer),samples=new Float32Array(Math.floor(bytes.length/2));
 for(let i=0;i<samples.length;i++)samples[i]=view.getInt16(i*2,true)/32768;
 return samples;
}
export class Resampler{
 constructor(rate,packetSize=1600){this.packetSize=packetSize;this.ratio=rate/16000;this.phase=0;this.sum=0;this.count=0;this.packet=[];}
 push(input,send){
  for(const x of input){this.sum+=x;this.count++;this.phase+=1;if(this.phase>=this.ratio){this.phase-=this.ratio;this.packet.push(this.sum/this.count);this.sum=0;this.count=0;if(this.packet.length===this.packetSize){send(pcm16(this.packet));this.packet=[];}}}
 }
}
const to64=bytes=>btoa(String.fromCharCode(...bytes));
export class TokyoLive{
 constructor(callbacks,access={}){this.access=access;this.cb=callbacks;this.closed=false;this.ready=false;this.nodes=new Set();this.nextTime=0;this.queue=Promise.resolve();this.abort=new AbortController();this.startupAudio=[];this.collectStartupAudio=false;}
 async start(){
  const Context=globalThis.AudioContext||globalThis.webkitAudioContext;
  if(!Context||!navigator.mediaDevices?.getUserMedia)throw Error('unsupported');
  this.ctx=new Context();
  const resumed=this.ctx.resume();
  try{
   const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
   if(this.closed){stream.getTracks().forEach(t=>t.stop());return;}
   this.stream=stream;
   await resumed;
   if(this.closed)return;
   if(this.ctx.state!=='running')throw Error('audio-context');
   this.collectStartupAudio = true;
   this.captureReady = this.capture().then(() => null, error => error);
   const data=await this.requestTicket();
   if(this.closed)return;
   if(!/^auth_tokens\//.test(data.token)||!/^models\/[\w.-]+$/.test(data.model)||!['v1alpha','v1beta'].includes(data.version))throw Error('invalid-token');
   const url=new URL('wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.'+data.version+'.GenerativeService.BidiGenerateContentConstrained');
   url.searchParams.set('access_token',data.token);
   const socket=new WebSocket(url);this.socket=socket;socket.binaryType='arraybuffer';
   this.setupTimer=setTimeout(()=>this.fail('live-connect-timeout'),18000);
   socket.onopen=()=>{if(!this.closed)this.send({setup:data.setup||{model:data.model,generationConfig:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:'Charon'}}}}}});};
   socket.onmessage=e=>{
    this.queue=this.queue.then(async()=>{
     if(this.closed)return;
     const text=typeof e.data==='string'?e.data:e.data instanceof ArrayBuffer?new TextDecoder().decode(e.data):await e.data.text();
     await this.message(JSON.parse(text),data.maxSeconds);
    }).catch(()=>this.fail('live-message-error'));
   };
   socket.onerror=()=>{if(!this.closed)this.cb.state('connecting','Canlı bağlantı kontrol ediliyor…');};
   socket.onclose=e=>{if(!this.closed)this.fail(/quota|resource.exhausted|rate.limit/i.test(e.reason||'')?'provider-quota':'live-closed-'+e.code);};
  }catch(e){if(!this.closed){this.stop();throw e;}}
 }
 async requestTicket(){
  const deadline=Date.now()+180000;
  for(;;){
   if(this.closed)throw Error('cancelled');
   if(Date.now()>=deadline)throw Error('queue-expired');
   const payload={...this.access,language:'tr',...(this.ticket?{ticket:this.ticket}:{})};
   const res=await fetch('/api/live-token',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:this.abort.signal});
   const data=await res.json();
   if(typeof data.ticket==='string'&&/^[a-f0-9-]{36}$/i.test(data.ticket))this.ticket=data.ticket;
   if(this.closed){this.releaseTicket();throw Error('cancelled');}
   if(!res.ok)throw Error(data.error||'live-unavailable');
   if(!data.queued)return data;
   if(!this.ticket)throw Error('invalid-ticket');
   this.collectStartupAudio = false;
   this.startupAudio.length = 0;
   for (const track of this.stream.getAudioTracks()) track.enabled = false;
   this.cb.state('queued','Canlı görüşme sırası: '+Math.max(1,Number(data.position)||1)+'. Lütfen bekleyin; isterseniz iptal edebilirsiniz.');
   await this.waitForSlot(Math.max(4000,Math.min(8000,Number(data.retryAfterMs)||4000))+Math.floor(Math.random()*800));
  }
 }
 waitForSlot(ms){
  const signal=this.abort.signal;
  return new Promise((resolve,reject)=>{
   if(signal.aborted){reject(Error('cancelled'));return;}
   const stop=()=>{clearTimeout(timer);reject(Error('cancelled'));};
   const timer=setTimeout(()=>{signal.removeEventListener('abort',stop);resolve();},ms);
   signal.addEventListener('abort',stop,{once:true});
  });
 }
 releaseTicket(){
  if(!this.ticket)return;
  const ticket=this.ticket;this.ticket=null;
  void fetch('/api/live-release',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ticket}),keepalive:true}).catch(()=>{});
 }
 send(value){if(!this.closed&&this.socket?.readyState===WebSocket.OPEN)this.socket.send(JSON.stringify(value));}
 microphonePacket(bytes) {
  if (this.closed) return;
  if (!this.ready) {
   if (!this.collectStartupAudio) return;
   // Keep at most one second while the approved session connects.
   if (this.startupAudio.length >= 20) this.startupAudio.shift();
   this.startupAudio.push(bytes);
   return;
  }
  if (this.socket?.readyState !== WebSocket.OPEN) return;
  if(this.socket.bufferedAmount>512000){this.fail('live-network-slow');return;}
  this.send({realtimeInput:{audio:{mimeType:'audio/pcm;rate=16000',data:to64(bytes)}}});
 }
 async capture(){
  const ctx=this.ctx;
  const resampler=new Resampler(ctx.sampleRate,800);
  const receive=samples=>{
   if (this.closed || (!this.ready && !this.collectStartupAudio)) return;
   resampler.push(samples, bytes => this.microphonePacket(bytes));
  };
  if(ctx.audioWorklet&&globalThis.AudioWorkletNode){
   try{await ctx.audioWorklet.addModule(new URL('./tokyo-microphone-worklet.js?v=20',import.meta.url));if(this.closed)return;this.processor=new AudioWorkletNode(ctx,'tokyo-microphone',{channelCount:1,channelCountMode:'explicit',outputChannelCount:[1]});this.processor.port.onmessage=e=>receive(e.data);}catch(e){if(this.closed)return;}
  }
  if(!this.processor){this.processor=ctx.createScriptProcessor(2048,1,1);this.processor.onaudioprocess=e=>receive(e.inputBuffer.getChannelData(0));}
  if(this.closed)return;
  this.input=ctx.createMediaStreamSource(this.stream);this.mute=ctx.createGain();this.mute.gain.value=0;
  this.input.connect(this.processor);this.processor.connect(this.mute);this.mute.connect(ctx.destination);
  for(const track of this.stream.getAudioTracks())track.addEventListener('ended',()=>this.fail('microphone-ended'),{once:true});
 }
 async message(msg,maxSeconds){
  if(msg.error){this.fail(/quota|resource.exhausted|rate.limit/i.test(String(msg.error.message||msg.error.status||''))?'provider-quota':'live-provider-error');return;}
  if(msg.setupComplete&&!this.ready){
   clearTimeout(this.setupTimer);
   const captureError = await this.captureReady;
   if (this.closed) return;
   if (captureError) throw captureError;
   this.ready = true;
   this.collectStartupAudio = false;
   for(const track of this.stream.getAudioTracks())track.enabled=true;
   for (const bytes of this.startupAudio.splice(0)) this.microphonePacket(bytes);
   this.cb.state('listening','Canlı bağlantı kuruldu. Dinliyorum…');
   this.sessionTimer=setTimeout(()=>this.fail('live-session-limit'),Math.min(120,Math.max(1,Number(maxSeconds)||120))*1000);
  }
  const calls = msg.toolCall?.functionCalls;
  if (Array.isArray(calls) && calls.length) {
   const functionResponses = calls.filter(call => typeof call.id === 'string' && typeof call.name === 'string').map(call => {
    const opened = call.name === 'open_tokyo_destination' && this.cb.navigate?.(call.args) === true;
    return {id:call.id, name:call.name, response:{opened}};
   });
   if (functionResponses.length) this.send({toolResponse:{functionResponses}});
  }
  const content=msg.serverContent;if(!content)return;
  if(content.interrupted){this.clearAudio();this.cb.state('listening','Dinliyorum…');}
  if(content.inputTranscription?.text)this.cb.heard(content.inputTranscription.text,!!content.inputTranscription.finished);
  if(content.outputTranscription?.text)this.cb.answer(content.outputTranscription.text,!!content.outputTranscription.finished);
  if(!content.interrupted)for(const part of content.modelTurn?.parts||[]){
   const audio=part.inlineData;if(audio?.data&&/^audio\/pcm/i.test(audio.mimeType||'')){const rate=Number(/rate=(\d+)/i.exec(audio.mimeType)?.[1])||24000;this.play(audio.data,rate);}
  }
  if(content.turnComplete){this.cb.turn();if(!this.nodes.size)this.cb.state('listening','Dinliyorum…');}
 }
 play(data,rate){
  if(this.closed||rate<8000||rate>48000)return;
  const samples=decodePcm(data);if(!samples.length)return;
  const ctx=this.ctx,buf=ctx.createBuffer(1,samples.length,rate);buf.copyToChannel(samples,0);
  const node=ctx.createBufferSource();node.buffer=buf;node.connect(ctx.destination);
  if(this.cb.waveOutput && typeof ctx.createAnalyser==='function'){
   if(!this.waveAnalyser){this.waveAnalyser=ctx.createAnalyser();this.cb.waveOutput(this.waveAnalyser);}
   node.connect(this.waveAnalyser);
  }
  this.nextTime=Math.max(ctx.currentTime+0.025,this.nextTime);node.start(this.nextTime);this.nextTime+=buf.duration;this.nodes.add(node);
  this.cb.state('speaking','Tokyo konuşuyor…');
  node.onended=()=>{this.nodes.delete(node);node.disconnect();if(!this.closed&&!this.nodes.size)this.cb.state('listening','Dinliyorum…');};
 }
 clearAudio(){for(const n of this.nodes){n.onended=null;try{n.stop();}catch{}n.disconnect();}this.nodes.clear();this.nextTime=0;}
 fail(code){if(this.closed)return;this.stop();this.cb.error(code);}
 stop(){
  if(this.closed)return;this.closed=true;this.ready=false;this.access={};this.collectStartupAudio=false;this.startupAudio.length=0;this.abort.abort();clearTimeout(this.setupTimer);clearTimeout(this.sessionTimer);this.clearAudio();
  if(this.socket){this.socket.onclose=null;this.socket.onerror=null;this.socket.onmessage=null;try{this.socket.close();}catch{}}
  this.releaseTicket();
  for(const t of this.stream?.getTracks()||[])t.stop();
  if(this.processor?.port)this.processor.port.close();if(this.processor)this.processor.onaudioprocess=null;
  this.input?.disconnect();this.processor?.disconnect();this.mute?.disconnect();
  if(this.ctx&&this.ctx.state!=='closed')void this.ctx.close().catch(()=>{});
 }
}
