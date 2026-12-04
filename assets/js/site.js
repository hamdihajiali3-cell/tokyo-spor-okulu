const heroArtwork = document.querySelector('.hero-artwork');
if (heroArtwork) {
  const useEmblem = () => {
    heroArtwork.classList.remove('hero-artwork');
    heroArtwork.src = 'tokyo-logo.webp';
  };
  heroArtwork.addEventListener('error', useEmblem, { once: true });
  if (heroArtwork.complete && !heroArtwork.naturalWidth) {
    heroArtwork.removeEventListener('error', useEmblem);
    useEmblem();
  }
}

// A short original chime, synthesized on the device without a download or microphone.
class OpeningChime {
  constructor(Context = globalThis.AudioContext || globalThis.webkitAudioContext) {
    this.Context = Context;
    this.generation = 0;
    this.nodes = [];
  }

  stop() {
    ++this.generation;
    clearTimeout(this.timer);
    for (const node of this.nodes) {
      try { node.stop?.(); } catch {}
      try { node.disconnect(); } catch {}
    }
    this.nodes = [];
  }

  async play() {
    this.stop();
    if (!this.Context) return false;
    const generation = this.generation;
    try {
      if (!this.context || this.context.state === 'closed') this.context = new this.Context();
      const context = this.context;
      if (context.state !== 'running') await context.resume();
      if (generation !== this.generation) return false;
      const start = context.currentTime;
      for (const [index, frequency] of [523.25, 659.25, 783.99].entries()) {
        const oscillator = context.createOscillator();
        const envelope = context.createGain();
        const at = start + index * .1;
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(frequency, at);
        envelope.gain.setValueAtTime(0, at);
        envelope.gain.linearRampToValueAtTime(.035 - index * .004, at + .025);
        envelope.gain.exponentialRampToValueAtTime(.0001, at + .85);
        envelope.gain.linearRampToValueAtTime(0, at + .9);
        oscillator.connect(envelope);
        envelope.connect(context.destination);
        this.nodes.push(oscillator, envelope);
        oscillator.start(at);
        oscillator.stop(at + .91);
      }
      this.timer = setTimeout(() => { if (generation === this.generation) this.stop(); }, 1250);
      return true;
    } catch {
      if (generation === this.generation) this.stop();
      return false;
    }
  }
}

const openingChime=new OpeningChime();

const programs=[['Karate','Teknik, denge ve disiplin.'],['Kick Boks','Temel vuruşlar ve kondisyon.'],['Kung Fu','Hareket, koordinasyon ve teknik.'],['Taekwondo','Ayak teknikleri ve esneklik.'],['Savunma Eğitimi','Güvenli, kontrollü savunma becerileri.'],['Kondisyon','Dayanıklılık ve fiziksel gelişim.'],['Sayokan','Türk savaş sanatı; teknik ve disiplin odaklı eğitim.']];const $=s=>document.querySelector(s);const wa='https://wa.me/905467695853?text=';programs.forEach(([name,desc],i)=>{const b=document.createElement('button');b.type='button';b.className='glass branch';b.innerHTML=`<span class="index">0${i+1} / BRANŞ</span><h3>${name}</h3><p>${desc}</p><span class="arrow" aria-hidden="true">↗</span>`;b.onclick=()=>{$('#programTitle').textContent=name;$('#programText').textContent=desc;$('#programLink').href=wa+encodeURIComponent('Merhaba, '+name+' eğitimi için kayıt koşulları hakkında bilgi almak istiyorum.');$('#program').showModal()};$('#cards').append(b)});const assistant=$('#assistant');document.querySelectorAll('[data-assistant]').forEach(b=>b.onclick=()=>{if(!assistant.open){assistant.showModal();assistant.dispatchEvent(new Event('tokyo-open'))}});document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());document.querySelectorAll('dialog:not(#assistant)').forEach(d=>d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}}));
assistant.addEventListener('close',()=>openingChime.stop());

assistant.addEventListener('tokyo-stop-chime',()=>openingChime.stop());
