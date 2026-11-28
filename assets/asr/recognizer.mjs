const jobs = new Map();
let worker;
let preparation;
let nextJob = 0;

function reset(error) {
  worker?.terminate();
  worker = undefined;
  preparation = undefined;
  for (const job of jobs.values()) {
    clearTimeout(job.timeout);
    job.reject(error);
  }
  jobs.clear();
}

function request(action, timeoutMs, samples) {
  return new Promise((resolve, reject) => {
    const id = ++nextJob;
    const timeout = setTimeout(() => reset(new Error('Speech recognition timed out')), timeoutMs);
    jobs.set(id, { resolve, reject, timeout });
    try {
      worker.postMessage({ id, action, samples }, samples ? [samples.buffer] : []);
    } catch (error) {
      reset(error);
    }
  });
}

export function prepare() {
  if (preparation) return preparation;
  if (typeof Worker !== 'function' || typeof WebAssembly !== 'object') {
    return Promise.reject(new Error('Local speech recognition is unavailable'));
  }
  try {
    worker = new Worker(new URL('./recognizer-worker.mjs?v=16', import.meta.url), { type: 'module' });
  } catch (error) {
    return Promise.reject(error);
  }
  worker.onmessage = ({ data }) => {
    const job = jobs.get(data.id);
    if (!job) return;
    if (data.error) {
      reset(new Error(data.error));
      return;
    }
    clearTimeout(job.timeout);
    jobs.delete(data.id);
    job.resolve(data.text);
  };
  worker.onerror = () => reset(new Error('Local speech recognition could not start'));
  worker.onmessageerror = () => reset(new Error('Local speech recognition returned invalid data'));
  preparation = request('prepare', 120_000);
  return preparation;
}

export async function transcribe(samples) {
  if (!(samples instanceof Float32Array) || samples.length > 30 * 16_000) {
    throw new TypeError('Expected up to 30 seconds of mono 16 kHz audio');
  }
  if (samples.length === 0) return '';
  await prepare();
  return request('transcribe', 45_000, samples.slice());
}
