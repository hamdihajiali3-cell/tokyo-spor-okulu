(()=>{'use strict';
const dialog=document.querySelector('#assistant'),status=document.querySelector('#status'),consent=document.querySelector('#tokyo-live-consent'),talk=document.querySelector('#tokyo-talk'),stop=document.querySelector('#tokyo-stop'),projection=document.querySelector('#tokyo-projection'),audio=document.querySelector('#tokyo-audio');
let room=null,busy=false,epoch=0,timer=null;
const dots=[...document.querySelectorAll('#tokyo-wave circle')], reduced=matchMedia('(prefers-reduced-motion: reduce)');let waveFrame=0,level=0,lastFrame=0;
const points=dots.map((dot,i)=>({dot,y:Number(dot.dataset.y),r:Number(dot.dataset.r),o:Number(dot.dataset.o),envelope:Math.pow(Math.sin(Math.PI*i/(dots.length-1)),1.5),offset:i*.28}));
function animateWave(t){if(!dialog.open){waveFrame=0;level=0;return;}if(t-lastFrame<32){waveFrame=requestAnimationFrame(animateWave);return;}lastFrame=t;const remote=room?[...room.remoteParticipants.values()]:[];const actual=Math.max(0,room?.localParticipant.audioLevel||0,...remote.map(p=>p.audioLevel||0));const target=Math.min(1,Math.sqrt(actual)*1.85);level+=(target-level)*(target>level?.38:.16);points.forEach(({dot,y,r,o,envelope,offset})=>{const phase=t/360-offset;const flow=.72*Math.sin(phase)+.28*Math.sin(phase*1.7+.8);const pulse=reduced.matches?0:.16*flow+level*(.48+.28*flow);const drift=reduced.matches?0:envelope*(7+level*20)*flow;dot.setAttribute('cy',String(50+y*(1+pulse)+drift));dot.setAttribute('r',String(r*(1+pulse*.6)));dot.setAttribute('opacity',String(Math.min(1,o*(1.15+pulse*.4))));});waveFrame=requestAnimationFrame(animateWave);}
function openingTone(){try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;const ctx=new AC();const now=ctx.currentTime;const master=ctx.createGain();master.gain.setValueAtTime(.0001,now);master.gain.exponentialRampToValueAtTime(.12,now+.035);master.gain.exponentialRampToValueAtTime(.0001,now+.36);master.connect(ctx.destination);[110,165,220,330].forEach((freq,i)=>{const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type=i===0?'triangle':'sine';osc.frequency.setValueAtTime(freq*.94,now);osc.frequency.exponentialRampToValueAtTime(freq,now+.12);gain.gain.value=[.65,.28,.15,.08][i];osc.connect(gain);gain.connect(master);osc.start(now);osc.stop(now+.38);});ctx.resume().catch(()=>ctx.close().catch(()=>{}));setTimeout(()=>ctx.close().catch(()=>{}),500);}catch{}}
function startWave(){if(!waveFrame)waveFrame=requestAnimationFrame(animateWave);}

const textToggle=document.querySelector('#tokyo-text-toggle'),details=document.querySelector('#tokyo-details');
function setDetails(hidden){details.hidden=hidden;textToggle.setAttribute('aria-expanded',String(!hidden));textToggle.setAttribute('aria-label',hidden?'Bilgileri göster':'Bilgileri gizle');}
textToggle.addEventListener('click',()=>setDetails(!details.hidden));
function show(state,message){dialog.dataset.state=state;status.textContent=message;}
function reset(){setDetails(false);clearTimeout(timer);timer=null;audio.replaceChildren();talk.hidden=false;talk.disabled=false;stop.hidden=true;consent.disabled=false;busy=false;}
async function end(message='Görüşme sona erdi.'){++epoch;const old=room;room=null;reset();show('idle',message);if(old)await old.disconnect().catch(()=>{});}
async function start(){if(busy||room)return;if(!consent.checked){setDetails(false);show('idle','Lütfen önce gizlilik bilgisini okuyup onaylayın.');consent.focus();return;}
 const LK=window.LivekitClient;if(!LK){show('idle','Sesli bağlantı yüklenemedi. Lütfen sayfayı yenileyin.');return;}
 busy=true;const run=++epoch;talk.disabled=true;consent.disabled=true;stop.hidden=false;show('idle','Bağlanıyor…');
 try{const r=new LK.Room({adaptiveStream:false,dynacast:false});room=r;
 r.on(LK.RoomEvent.TrackSubscribed,(track)=>{if(run!==epoch||track.kind!==LK.Track.Kind.Audio)return;const element=track.attach();audio.append(element);element.play().catch(()=>show('idle','Sesi açmak için mikrofon simgesine dokunun.'));});
 r.on(LK.RoomEvent.TrackUnsubscribed,track=>track.detach().forEach(el=>el.remove()));
 r.on(LK.RoomEvent.ActiveSpeakersChanged,speakers=>{if(run===epoch)show(speakers.some(p=>p!==r.localParticipant)?'speaking':'listening',speakers.some(p=>p!==r.localParticipant)?'Tokyo konuşuyor…':'Dinliyorum…');});
 r.on(LK.RoomEvent.Reconnecting,()=>{if(run===epoch)show('idle','Bağlantı yeniden kuruluyor…');});
 r.on(LK.RoomEvent.Reconnected,()=>{if(run===epoch)show('listening','Dinliyorum…');});
 r.on(LK.RoomEvent.Disconnected,()=>{if(run===epoch)void end('Bağlantı sona erdi.');});
 await r.startAudio().catch(()=>{});
 const resp=await fetch('/api/tokyo-live-token',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"consent":true}',cache:'no-store'});const data=await resp.json();if(!resp.ok)throw Error(data.error||'Bağlantı kurulamadı.');
 if(run!==epoch)return;await r.connect(data.serverUrl,data.participantToken);if(run!==epoch){await r.disconnect();return;}
 await r.localParticipant.setMicrophoneEnabled(true,{echoCancellation:true,noiseSuppression:true,autoGainControl:true});if(run!==epoch){await r.disconnect();return;}
 busy=false;talk.hidden=true;show('listening','Dinliyorum…');timer=setTimeout(()=>void end('Görüşme süresi doldu.'),300000);
 }catch(e){if(run===epoch)await end(e.name==='NotAllowedError'?'Mikrofon izni gerekli.':'Bağlantı kurulamadı: '+(e.message||'Tekrar deneyin.'));}}
document.querySelectorAll('[data-tokyo-voice]').forEach(b=>b.addEventListener('click',()=>{if(!dialog.open){dialog.showModal();startWave();openingTone();}}));
talk.addEventListener('click',start);projection.addEventListener('click',()=>room&&!busy?room.startAudio().catch(()=>{}):start());stop.addEventListener('click',()=>void end());dialog.querySelector('.tokyo-close').addEventListener('click',()=>{dialog.close();void end();});dialog.addEventListener('cancel',()=>void end());window.addEventListener('pagehide',()=>void end());})();