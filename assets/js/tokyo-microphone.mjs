const modelSampleRate = 16000;
const speechMinimumSeconds = 0.20;
const silenceSeconds = 1.65;
const recordingLimitSeconds = 15;

export class TokyoMicrophone {
  #context = null;
  #worklet = null;
  #stream = null;
  #recording = null;
  #playback = null;
  #generation = 0;
  #clipCache = new Map();

  #audioContext() {
    if (!this.#context || this.#context.state === 'closed') {
      const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Context) throw new Error('unsupported');
      this.#context = new Context();
      this.#worklet = null;
    }
    return this.#context;
  }

  async #makeProcessor(context, receive) {
    if (context.audioWorklet && globalThis.AudioWorkletNode) {
      try {
        this.#worklet ??= context.audioWorklet.addModule(
          new URL('./tokyo-microphone-worklet.js?v=17', import.meta.url),
        );
        await this.#worklet;
        const node = new AudioWorkletNode(context, 'tokyo-microphone', {
          channelCount: 1,
          channelCountMode: 'explicit',
          outputChannelCount: [1],
        });
        node.port.onmessage = event => receive(event.data);
        return node;
      } catch (error) {
        if (!context.createScriptProcessor) throw error;
      }
    }
    if (!context.createScriptProcessor) throw new Error('unsupported');
    const node = context.createScriptProcessor(2048, 1, 1);
    node.onaudioprocess = event => receive(event.inputBuffer.getChannelData(0).slice());
    return node;
  }

  async start(onSilence) {
    const media = globalThis.navigator?.mediaDevices;
    if (!media?.getUserMedia) throw new Error('unsupported');
    const generation = ++this.#generation;
    this.#detach(this.#recording);
    this.#stopPlayback();

    const context = this.#audioContext();
    // Resume while the user gesture is active, even if permission takes time.
    const resumed = context.resume().then(() => true, () => false);
    let stream = this.#stream;
    const recording = {
      chunks: [],
      samples: 0,
      loudSamples: 0,
      lastSound: 0,
      heardSpeech: false,
      noiseFloor: 0.002,
      sampleRate: context.sampleRate,
      peak: 0,
      firstSound: null,
    };
    try {
      if (!stream?.getAudioTracks().some(track => track.readyState === 'live')) {
        this.#closeStream();
        stream = await media.getUserMedia({
          audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          video: false,
        });
        if (generation !== this.#generation) {
          for (const track of stream.getTracks()) track.stop();
          throw new Error('cancelled');
        }
        this.#stream = stream;
      }

      recording.tracks = stream.getAudioTracks();
      if (!recording.tracks.some(track => track.readyState === 'live')) {
        throw new DOMException('No live audio input', 'NotFoundError');
      }
      for (const track of recording.tracks) track.enabled = false;
      this.#recording = recording;
      const audioReady = await resumed;
      if (generation !== this.#generation) throw new Error('cancelled');
      if (!audioReady) throw new Error('audio-unavailable');

      let reported = false;
      const finish = () => {
        if (reported || this.#recording !== recording) return;
        reported = true;
        onSilence();
      };
      recording.processor = await this.#makeProcessor(context, samples => {
        if (reported || this.#recording !== recording) return;
        this.#append(recording, samples);
        if (recording.heardSpeech && recording.samples - recording.lastSound >= context.sampleRate * silenceSeconds) {
          finish();
        }
      });
      if (generation !== this.#generation) throw new Error('cancelled');

      recording.input = context.createMediaStreamSource(stream);
      recording.mute = context.createGain();
      recording.mute.gain.value = 0;
      recording.input.connect(recording.processor);
      recording.processor.connect(recording.mute);
      recording.mute.connect(context.destination);
      recording.onEnded = finish;
      for (const track of recording.tracks) {
        track.addEventListener('ended', finish);
        track.enabled = true;
      }
      recording.timer = setTimeout(finish, recordingLimitSeconds * 1000);
    } catch (error) {
      this.#detach(recording);
      if (generation === this.#generation) this.#closeStream();
      throw error;
    }
  }

  #append(recording, samples) {
    const remaining = recording.sampleRate * recordingLimitSeconds - recording.samples;
    if (remaining <= 0 || samples.length === 0) return;
    const chunk = remaining < samples.length ? samples.subarray(0, remaining) : samples;
    recording.chunks.push(chunk);
    recording.samples += chunk.length;

    let energy = 0;
    for (const value of chunk) { energy += value * value; recording.peak = Math.max(recording.peak, Math.abs(value)); }
    const rms = Math.sqrt(energy / chunk.length);
    const threshold = Math.max(0.0035, Math.min(0.028, recording.noiseFloor * 2.5));
    if (rms >= threshold) {
      if (recording.firstSound === null) recording.firstSound = recording.samples - chunk.length;
      recording.loudSamples += chunk.length;
      recording.lastSound = recording.samples;
      if (recording.loudSamples >= recording.sampleRate * speechMinimumSeconds) {
        recording.heardSpeech = true;
      }
    } else {
      recording.loudSamples = Math.max(0, recording.loudSamples - chunk.length);
      recording.noiseFloor = recording.noiseFloor * 0.96 + rms * 0.04;
    }
  }

  #detach(recording) {
    if (!recording) return;
    clearTimeout(recording.timer);
    if (this.#recording === recording) {
      this.#recording = null;
      for (const track of recording.tracks || []) track.enabled = false;
    }
    if (recording.onEnded) {
      for (const track of recording.tracks) track.removeEventListener('ended', recording.onEnded);
    }
    recording.input?.disconnect();
    recording.mute?.disconnect();
    if (recording.processor) {
      if (recording.processor.port) recording.processor.port.close();
      else recording.processor.onaudioprocess = null;
      recording.processor.disconnect();
      recording.processor = null;
    }
  }

  #closeStream() {
    for (const track of this.#stream?.getTracks() || []) track.stop();
    this.#stream = null;
  }

  async stop({manual=false}={}) {
    const recording = this.#recording;
    ++this.#generation;
    this.#detach(recording);
    if (!recording || (!recording.heardSpeech && (!manual || recording.samples < recording.sampleRate * 0.2))) throw new Error('no-speech');

    const samples = new Float32Array(recording.samples);
    let offset = 0;
    for (const chunk of recording.chunks) {
      samples.set(chunk, offset);
      offset += chunk.length;
    }
    const leading = Math.max(0, (recording.firstSound ?? 0) - Math.floor(recording.sampleRate * 0.30));
    const trailing = recording.heardSpeech ? Math.min(samples.length, recording.lastSound + Math.floor(recording.sampleRate * 0.40)) : samples.length;
    const speech = samples.subarray(leading, Math.max(leading + 1, trailing));
    // Remove DC offset and amplify quiet input without clipping or amplifying silence excessively.
    let sum = 0; for (const x of speech) sum += x;
    const mean = sum / speech.length;
    const gain = Math.min(6, Math.max(1, 0.45 / Math.max(recording.peak, 0.005)));
    const normalized = Float32Array.from(speech, x => Math.max(-0.98, Math.min(0.98, (x - mean) * gain)));
    if (recording.sampleRate === modelSampleRate) return normalized;

    const OfflineContext = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
    if (!OfflineContext) throw new Error('unsupported');
    const frameCount = Math.ceil(normalized.length * modelSampleRate / recording.sampleRate);
    const offline = new OfflineContext(1, frameCount, modelSampleRate);
    const source = offline.createBufferSource();
    source.buffer = offline.createBuffer(1, normalized.length, recording.sampleRate);
    source.buffer.getChannelData(0).set(normalized);
    source.connect(offline.destination);
    source.start();
    return (await offline.startRendering()).getChannelData(0);
  }

  async play(url) {
    ++this.#generation;
    this.#detach(this.#recording);
    this.#stopPlayback();
    const context = this.#audioContext();
    const playback = { controller: new AbortController() };
    this.#playback = playback;
    try {
      await context.resume();
      if (this.#playback !== playback) return;
      const key = String(url);
      let buffer = this.#clipCache.get(key);
      if (!buffer) {
        const response = await fetch(url, { signal: playback.controller.signal });
        if (!response.ok) throw new Error('audio-unavailable');
        buffer = await context.decodeAudioData(await response.arrayBuffer());
        if (this.#playback === playback) {
          if (this.#clipCache.size >= 6) this.#clipCache.delete(this.#clipCache.keys().next().value);
          this.#clipCache.set(key, buffer);
        }
      }
      if (this.#playback !== playback) return;

      const node = context.createBufferSource();
      playback.node = node;
      node.buffer = buffer;
      node.connect(context.destination);
      await new Promise(resolve => {
        playback.complete = resolve;
        node.onended = resolve;
        node.start();
      });
    } catch (error) {
      if (this.#playback === playback) throw error;
    } finally {
      if (this.#playback === playback) this.#stopPlayback();
    }
  }

  #stopPlayback() {
    const playback = this.#playback;
    if (!playback) return;
    this.#playback = null;
    playback.controller.abort();
    if (playback.node) {
      playback.node.onended = null;
      try { playback.node.stop(); } catch {}
      playback.node.disconnect();
    }
    playback.complete?.();
  }

  cancelPlayback() { this.#stopPlayback(); }

  cancel() {
    ++this.#generation;
    this.#detach(this.#recording);
    this.#closeStream();
    this.#stopPlayback();
  }

  release() {
    this.cancel();
    const context = this.#context;
    this.#context = null;
    this.#worklet = null;
    this.#clipCache.clear();
    if (context && context.state !== 'closed') void context.close().catch(() => {});
  }
}
