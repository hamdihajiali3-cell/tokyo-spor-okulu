import { createOnlineRecognizer, initASRModule } from './vendor/index.js';

const sampleRate = 16_000;
const modelFiles = ['encoder.int8.onnx', 'decoder.onnx', 'joiner.int8.onnx', 'tokens.txt'];
let ready;

async function loadRecognizer() {
  const files = modelFiles.map(async name => {
    const response = await fetch(new URL('./model/' + name, import.meta.url));
    if (!response.ok) throw new Error('Could not load the local Turkish model');
    return [name, new Uint8Array(await response.arrayBuffer())];
  });
  const [module, model] = await Promise.all([initASRModule(), Promise.all(files)]);
  for (const [name, bytes] of model) {
    module.FS_createDataFile('/', name, bytes, true, false, true);
  }
  return createOnlineRecognizer(module, {
    featConfig: { sampleRate, featureDim: 80 },
    modelConfig: {
      transducer: {
        encoder: '/encoder.int8.onnx',
        decoder: '/decoder.onnx',
        joiner: '/joiner.int8.onnx',
      },
      tokens: '/tokens.txt',
      debug: 0,
      numThreads: 1,
    },
    decodingMethod: 'modified_beam_search',
    maxActivePaths: 4,
    enableEndpoint: 0,
  });
}

function decode(recognizer, samples) {
  const stream = recognizer.createStream();
  try {
    // Feed short chunks as expected by the streaming transducer. Preserve the
    // best nonempty partial even if the final padded result is empty.
    const chunkSize = sampleRate / 4;
    let best = '';
    const drain = () => {
      while (recognizer.isReady(stream)) recognizer.decode(stream);
      const text = String(recognizer.getResult(stream).text || '').trim();
      if (text) best = text;
    };
    for (let offset = 0; offset < samples.length; offset += chunkSize) {
      stream.acceptWaveform(sampleRate, samples.subarray(offset, offset + chunkSize));
      drain();
    }
    stream.acceptWaveform(sampleRate, new Float32Array(sampleRate * 1.5));
    drain();
    stream.inputFinished();
    drain();
    return best;
  } finally {
    stream.free();
  }
}

self.onmessage = async ({ data: { id, action, samples } }) => {
  try {
    ready ??= loadRecognizer();
    const recognizer = await ready;
    const text = action === 'transcribe' ? decode(recognizer, samples) : '';
    self.postMessage({ id, text });
  } catch (error) {
    self.postMessage({ id, error: error instanceof Error ? error.message : String(error) });
  }
};
