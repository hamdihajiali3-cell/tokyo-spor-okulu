const dialog = document.querySelector('#assistant');
const canvas = dialog.querySelector('.tokyo-hologram-art');
const context = canvas.getContext('2d');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const artwork = new Image();
artwork.src = new URL('../tokyo-hologram-projection.png', import.meta.url).href;


const columns = [0, 150, 208, 242, 272, 302, 333, 371, 430, 475, 512, 549, 592, 652, 691, 721, 751, 781, 815, 875, 1024];
const visibleHeight = 925;
let frame = 0;
let lastFrame = -Infinity;
let envelope = 0;
let vowel = 0;
let voice;
const recordings = new Map();

function cacheVoice(url) {
  if (!recordings.has(url) && typeof OfflineAudioContext !== 'undefined') {
    recordings.set(url, null);
    fetch(url).then(response => {
      if (!response.ok) throw new Error('Voice clip unavailable');
      return response.arrayBuffer();
    }).then(bytes => new OfflineAudioContext(1, 1, 22050).decodeAudioData(bytes))
      .then(buffer => recordings.set(url, { rate: buffer.sampleRate, samples: buffer.getChannelData(0) }))
      .catch(() => {});
  }
}

cacheVoice(new URL('../audio/tokyo/greeting.mp3?v=5', import.meta.url).href);

dialog.addEventListener('tokyo-hologram-voice', event => {
  voice = event.detail;
  cacheVoice(voice.currentSrc);
});

function recordedMouth() {
  const recording = voice && recordings.get(voice.currentSrc);
  if (!recording || voice.paused || voice.ended) return null;
  const center = Math.floor(voice.currentTime * recording.rate);
  const radius = Math.round(.014 * recording.rate);
  const start = Math.max(1, center - radius);
  const end = Math.min(recording.samples.length, center + radius);
  let energy = 0;
  let change = 0;
  for (let i = start; i < end; i++) {
    const sample = recording.samples[i];
    energy += sample * sample;
    change += Math.abs(sample - recording.samples[i - 1]);
  }
  const count = Math.max(1, end - start);
  const level = Math.sqrt(energy / count);
  return {
    opening: Math.min(1, Math.max(0, (level - .016) * 7.5)),
    spread: Math.min(1, change / (count * Math.max(.012, level)) * 1.8),
  };
}

function speechStrength(time, talking) {
  const recorded = talking ? recordedMouth() : null;
  const target = recorded?.opening ?? (talking ? Math.abs(Math.sin(time * 13) * Math.cos(time * 5.2)) : 0);
  vowel += ((recorded?.spread ?? (talking ? .48 + Math.sin(time * 4.1) * .35 : 0)) - vowel) * .3;
  envelope += (target - envelope) * (target > envelope ? .45 : .24);
  return envelope;
}
function draw(timestamp) {
  if (!artwork.complete || !artwork.naturalWidth) return;
  const still = reducedMotion.matches;
  const time = still ? 0 : timestamp / 1000;
  const scale = canvas.width / 1024;
  const top = 14;
  const sway = Math.sin(time * 1.3) * 9;
  const breath = Math.sin(time * 2.3) * 6;
  const talking = !still && (dialog.dataset.clipPlaying === 'true' || dialog.dataset.state === 'speaking');
  const mouth = still ? 0 : speechStrength(time, talking);
  context.clearRect(0, 0, canvas.width, canvas.height);

  for (let y = 0; y < visibleHeight; y += 7) {
    const centerWeight = Math.max(0, 1 - y / visibleHeight);
    const shoulderWeight = Math.exp(-(((y - 345) / 155) ** 2));
    const edges = columns.map(x => {
      const bodyWeight = Math.max(0, 1 - Math.abs(x - 512) / 470);
      return (x + bodyWeight * (sway * centerWeight + (x - 512) / 260 * breath * shoulderWeight)) * scale;
    });
    for (let i = 0; i < columns.length - 1; i++) {
      context.drawImage(artwork, columns[i], y, columns[i + 1] - columns[i], 7,
        edges[i], y * scale + top, edges[i + 1] - edges[i] + .1, 7 * scale + .1);
    }
  }
  if (mouth > .065) drawMouth(scale, top, sway, mouth);
  drawScanlines(scale, top, time, still);
}

function drawMouth(scale, top, sway, amount) {
  const x = (513 + sway * (1 - 176 / visibleHeight)) * scale;
  const y = 176 * scale + top;
  const open = amount * 20;
  const width = 13 + vowel * 12;

  context.save();
  context.translate(x, y);
  context.scale(scale, scale);
  context.beginPath();
  context.ellipse(0, 10, 33, 25, 0, 0, Math.PI * 2);
  context.clip();
  // Move the original lip and chin pixels down to keep the portrait's texture.
  context.drawImage(artwork, 480, 177, 66, 33, -33, 1 + open * .46, 66, 33);
  context.beginPath();
  context.moveTo(-width, 0);
  context.bezierCurveTo(-width * .55, -2.7, width * .55, -2.7, width, 0);
  context.bezierCurveTo(width * .66, open * .52, width * .24, open, 0, open);
  context.bezierCurveTo(-width * .45, open, -width * .78, open * .43, -width, 0);
  const cavity = context.createLinearGradient(0, -2, 0, Math.max(1, open));
  cavity.addColorStop(0, '#37191e');
  cavity.addColorStop(.65, '#2e141a');
  cavity.addColorStop(1, '#71352f');
  context.fillStyle = cavity;
  context.fill();
  context.clip();
  if (open > 4) {
    context.fillStyle = '#d2a086';
    context.beginPath();
    context.ellipse(0, .1, width * .62, 1.65, 0, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
}

function drawScanlines(scale, top, time, still) {
  context.save();
  context.globalCompositeOperation = 'source-atop';
  context.fillStyle = '#ffd3a922';
  for (let y = top; y < canvas.height; y += 4) {
    context.fillRect(0, y, canvas.width, .75);
  }
  if (!still) {
    const sweep = top + (time * 82) % (visibleHeight * scale);
    const band = context.createLinearGradient(0, sweep - 22, 0, sweep + 22);
    band.addColorStop(0, '#ff703000');
    band.addColorStop(.52, '#ff9b5a3d');
    band.addColorStop(1, '#ff703000');
    context.fillStyle = band;
    context.fillRect(0, sweep - 22, canvas.width, 44);
  }
  context.restore();
}

function update(timestamp) {
  if (!dialog.open) {
    frame = 0;
    return;
  }
  if (timestamp - lastFrame >= 31) {
    lastFrame = timestamp;
    draw(timestamp);
  }
  frame = requestAnimationFrame(update);
}

dialog.addEventListener('tokyo-open', () => {
  lastFrame = -Infinity;
  if (!frame) frame = requestAnimationFrame(update);
});

const projection = canvas.closest('.tokyo-projection');

dialog.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse' || reducedMotion.matches) return;
  const x = event.clientX / dialog.clientWidth - .5;
  const y = event.clientY / dialog.clientHeight - .5;
  projection.style.setProperty('--hologram-x', `${x * 26}px`);
  projection.style.setProperty('--hologram-y', `${y * 12}px`);
  projection.style.setProperty('--projection-x', `${x * 7}px`);
});

function resetDepth() {
  for (const name of ['--hologram-x', '--hologram-y', '--projection-x']) {
    projection.style.removeProperty(name);
  }
}

dialog.addEventListener('pointerleave', resetDepth);
dialog.addEventListener('close', () => {
  envelope = 0;
  resetDepth();
});

dialog.addEventListener('click', event => {
  if (event.target === dialog || event.target.classList.contains('tokyo-hologram-stage')) {
    dialog.close();
  }
});
