// Native audio first; retain the existing Web Audio decoder as a fallback.
export class TokyoAudioOutput {
  #audio;
  #active;
  constructor(fallback, audio = new Audio()) {
    this.fallback = fallback;
    this.#audio = audio;
    audio.preload = 'auto';
    audio.volume = 1;
    audio.muted = false;
  }
  stop() {
    const active = this.#active;
    this.#active = undefined;
    if (active) active.finish(false);
    this.#audio.pause();
    this.#audio.removeAttribute('src');
    this.#audio.load();
    if (active) this.fallback.cancelPlayback();
  }
  play(url) {
    this.stop();
    const audio = this.#audio;
    const source = String(url);
    return new Promise((resolve, reject) => {
      let timer;
      let done = false;
      const cleanup = () => {
        clearTimeout(timer);
        audio.removeEventListener('ended', ended);
        audio.removeEventListener('error', failed);
      };
      const finish = (played, error) => {
        if (done) return;
        done = true;
        cleanup();
        if (this.#active === active) this.#active = undefined;
        if (error) reject(error); else resolve(played);
      };
      const active = {finish};
      this.#active = active;
      const ended = () => finish(true);
      let fallingBack = false;
      const failed = () => {
        if (done || fallingBack) return;
        fallingBack = true;
        cleanup();
        audio.pause();
        timer = setTimeout(() => {
          this.fallback.cancelPlayback();
          finish(false, new Error('audio-output-timeout'));
        }, 25000);
        Promise.resolve().then(()=>{if(!done)return this.fallback.play(url);}).then(
          ()=>finish(true), err=>finish(false, err)
        );
      };
      audio.addEventListener('ended', ended);
      audio.addEventListener('error', failed);
      timer = setTimeout(failed, 25000);
      try {
        audio.src = source;
        audio.muted = false;
        audio.volume = 1;
        Promise.resolve(audio.play()).catch(failed);
      } catch { failed(); }
    });
  }
}
