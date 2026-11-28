class TokyoMicrophoneProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Float32Array(2048);
    this.length = 0;
  }

  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!channel) return true;

    let offset = 0;
    while (offset < channel.length) {
      const size = Math.min(this.buffer.length - this.length, channel.length - offset);
      this.buffer.set(channel.subarray(offset, offset + size), this.length);
      this.length += size;
      offset += size;
      if (this.length === this.buffer.length) {
        this.port.postMessage(this.buffer, [this.buffer.buffer]);
        this.buffer = new Float32Array(2048);
        this.length = 0;
      }
    }
    return true;
  }
}

registerProcessor('tokyo-microphone', TokyoMicrophoneProcessor);
