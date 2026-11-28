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
    },
    decodingMethod: 'greedy_search',
    enableEndpoint: 0,
  });
}

function decode(recognizer, samples) {
  const stream = recognizer.createStream();
  try {
    stream.acceptWaveform(sampleRate, samples);
    // Provide context for the model's final 640 ms chunk.
    stream.acceptWaveform(sampleRate, new Float32Array(sampleRate));
    stream.inputFinished();
    while (recognizer.isReady(stream)) recognizer.decode(stream);
    return recognizer.getResult(stream).text.trim();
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
