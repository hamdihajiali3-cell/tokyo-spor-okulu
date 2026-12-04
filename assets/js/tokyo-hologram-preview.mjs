const dialog = document.querySelector('#assistant');
const canvas = dialog.querySelector('.tokyo-hologram-art');
const context = canvas.getContext('2d');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const samplesByUrl = new Map();
let voice;
let liveOutput;
let frame = 0;
let level = 0;
let phase = 0;
let previousTimestamp;

function cacheVoice(url) {
  if (!url || samplesByUrl.has(url) || typeof OfflineAudioContext === 'undefined') return;
  samplesByUrl.set(url,null);
  fetch(url).then(response => {
    if (!response.ok) throw new Error('Voice clip unavailable');
    return response.arrayBuffer();
  }).then(bytes => new OfflineAudioContext(1,1,22050).decodeAudioData(bytes))
    .then(buffer => samplesByUrl.set(url,{rate:buffer.sampleRate,samples:buffer.getChannelData(0)}))
    .catch(() => {});
}
cacheVoice(new URL('../audio/tokyo/greeting.mp3?v=5',import.meta.url).href);

dialog.addEventListener('tokyo-hologram-voice',event => {
  voice=event.detail;
  cacheVoice(voice.currentSrc || voice.src);
});
dialog.addEventListener('tokyo-wave-output',event => {
  const analyser=event.detail;
  liveOutput={analyser,samples:new Float32Array(analyser.fftSize)};
});

function energy() {
  if (dialog.dataset.state==='speaking' && liveOutput) {
    const {analyser,samples}=liveOutput;
    analyser.getFloatTimeDomainData(samples);
    return Math.sqrt(samples.reduce((sum,sample)=>sum+sample*sample,0)/samples.length);
  }
  if (!voice || voice.paused || voice.ended) return 0;
  const recording=samplesByUrl.get(voice.currentSrc || voice.src);
  if (!recording) return 0;
  const {samples,rate}=recording;
  const center=Math.floor(voice.currentTime*rate);
  const start=Math.max(0,center-280),end=Math.min(samples.length,center+280);
  let sum=0;
  for(let i=start;i<end;i++)sum+=samples[i]**2;
  return Math.sqrt(sum/Math.max(1,end-start));
}

function draw(timestamp) {
  const {width,height}=canvas;
  const motion=!reducedMotion.matches;
  const active=motion && (dialog.dataset.state==='speaking' || dialog.dataset.clipPlaying==='true');
  const target=active?Math.min(1,energy()*7):0;
  const elapsed=previousTimestamp===undefined?0:Math.min(50,timestamp-previousTimestamp);
  previousTimestamp=timestamp;
  const responseTime=target>level?24:65;
  level=motion?level+(target-level)*(1-Math.exp(-elapsed/responseTime)):0;
  phase=motion?(phase+elapsed*(active?.006:.0023))%(40*Math.PI):0;
  context.clearRect(0,0,width,height);
  for(let i=0;i<63;i++){
    const pos=i/62,taper=Math.sin(Math.PI*pos)**.86;
    const x=width*(.04+.92*pos);
    const signal=Math.sin(pos*17-phase)+.28*Math.sin(pos*33+phase*.65);
    const y=height*.5+signal*taper*height*(.13+level*.23);
    const radius=1.2+taper*(2.5+level*2.3);
    context.beginPath();
    context.arc(x,y,radius,0,2*Math.PI);
    context.fillStyle='rgba(255,'+Math.round(84+level*95)+',57,'+(.34+.59*taper)+')';
    context.shadowColor='#f74728';
    context.shadowBlur=radius*(2+level*2);
    context.fill();
  }
}
function update(timestamp) {
  if (!dialog.open) {frame=0;return;}
  draw(timestamp);
  frame=requestAnimationFrame(update);
}
dialog.addEventListener('tokyo-open',()=>{if(!frame)frame=requestAnimationFrame(update);});
dialog.addEventListener('close',()=>{
  cancelAnimationFrame(frame);
  frame=0;level=0;phase=0;previousTimestamp=undefined;liveOutput=null;
});
dialog.addEventListener('click',event=>{
  if(event.target===dialog || event.target.classList.contains('tokyo-hologram-stage')) dialog.close();
});
