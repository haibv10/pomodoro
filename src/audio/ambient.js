import { app, isRunning } from '../core/store.js';
import { random } from '../core/util.js';
import { audioContext, audioOutput } from './context.js';
import { customTrack } from './custom-track.js';

const NOISE_SECONDS = 10;
const LOOKAHEAD = 1.5;
const SCHEDULE_INTERVAL = 400;
const FADE_IN = 1.2;
const FADE_OUT = 0.4;
const PREVIEW_TIME = 3000;
const LEVEL = 0.8;

const ambient = { on: false, nodes: [], gain: null, timers: [], previewTimer: 0, element: null };
const noiseBuffers = {};
let context = null;

function renderNoise(kind, length) {
  const samples = new Float32Array(length);
  let brown = 0;
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    if (kind === 'brown') {
      brown = (brown + 0.02 * white) / 1.02;
      samples[i] = brown * 3.5;
    } else if (kind === 'pink') {
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      samples[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    } else {
      samples[i] = white * 0.3;
    }
  }
  return samples;
}

function createNoise(kind) {
  const rate = context.sampleRate;
  const length = rate * NOISE_SECONDS;
  const fade = rate;
  const buffer = context.createBuffer(2, length, rate);
  for (let channel = 0; channel < 2; channel++) {
    const samples = renderNoise(kind, length + fade);
    const data = buffer.getChannelData(channel);
    data.set(samples.subarray(0, length));
    for (let i = 0; i < fade; i++) {
      const mix = i / fade;
      data[i] = samples[i] * Math.sqrt(mix) + samples[length + i] * Math.sqrt(1 - mix);
    }
  }
  return buffer;
}

const noise = (kind) => (noiseBuffers[kind] ||= createNoise(kind));

function gainNode(value) {
  const node = context.createGain();
  node.gain.value = value;
  return node;
}

function filterNode(type, frequency, q = 0.7) {
  const node = context.createBiquadFilter();
  node.type = type;
  node.frequency.value = frequency;
  node.Q.value = q;
  return node;
}

function chain(...nodes) {
  nodes.reduce((source, target) => source.connect(target));
  return nodes[0];
}

function noiseSource(kind) {
  const source = context.createBufferSource();
  source.buffer = noise(kind);
  source.loop = true;
  source.start(0, random(0, 9));
  ambient.nodes.push(source);
  return source;
}

function modulate(param, rate, depth, base) {
  param.value = base;
  const oscillator = context.createOscillator();
  oscillator.frequency.value = rate;
  oscillator.connect(gainNode(depth)).connect(param);
  oscillator.start();
  ambient.nodes.push(oscillator);
}

function burst(time, frequency, q, volume, length, destination) {
  const source = context.createBufferSource();
  const envelope = context.createGain();
  source.buffer = noise('white');
  envelope.gain.setValueAtTime(0, time);
  envelope.gain.linearRampToValueAtTime(volume, time + 0.002);
  envelope.gain.exponentialRampToValueAtTime(0.0001, time + length);
  chain(source, filterNode('bandpass', frequency, q), envelope, destination);
  source.start(time, random(0, 9), length + 0.05);
}

function schedule(nextEvent) {
  let at = context.currentTime + 0.1;
  const run = () => {
    const horizon = context.currentTime + LOOKAHEAD;
    if (at < context.currentTime) at = context.currentTime + 0.05;
    while (at < horizon) at += nextEvent(at);
  };
  run();
  ambient.timers.push(setInterval(run, SCHEDULE_INTERVAL));
}

const SCENES = {
  white(output) {
    chain(noiseSource('white'), filterNode('lowpass', 8000), gainNode(0.7), output);
  },
  pink(output) {
    chain(noiseSource('pink'), gainNode(1), output);
  },
  brown(output) {
    chain(noiseSource('brown'), filterNode('lowpass', 900), gainNode(1.1), output);
  },
  rain(output) {
    const hiss = gainNode(0.6);
    chain(noiseSource('pink'), filterNode('highpass', 600), filterNode('lowpass', 7500), hiss, output);
    modulate(hiss.gain, 0.11, 0.12, 0.6);
    chain(noiseSource('brown'), filterNode('lowpass', 350), gainNode(0.55), output);
    schedule((time) => {
      burst(time, random(2200, 6700), 5, random(0.04, 0.16), random(0.02, 0.07), output);
      return random(0.008, 0.058);
    });
  },
  ocean(output) {
    const swell = filterNode('lowpass', 600);
    const body = gainNode(0.5);
    const foam = gainNode(0.15);
    chain(noiseSource('brown'), swell, body, output);
    modulate(swell.frequency, 0.075, 450, 700);
    modulate(body.gain, 0.075, 0.45, 0.55);
    chain(noiseSource('pink'), filterNode('highpass', 1500), foam, output);
    modulate(foam.gain, 0.075, 0.14, 0.15);
  },
  fire(output) {
    chain(noiseSource('brown'), filterNode('lowpass', 450), gainNode(0.8), output);
    chain(noiseSource('pink'), filterNode('bandpass', 900, 0.5), gainNode(0.12), output);
    schedule((time) => {
      const crackles = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < crackles; i++) {
        burst(time + i * 0.014, random(1400, 5200), 2.5, random(0.15, 0.6), random(0.006, 0.026), output);
      }
      return random(0.04, 0.44);
    });
  },
  tick(output) {
    let count = 0;
    schedule((time) => {
      const high = count++ % 2 === 0;
      burst(time, high ? 2600 : 1900, 9, 0.6, 0.035, output);
      burst(time, high ? 900 : 700, 4, 0.25, 0.05, output);
      return 1;
    });
  },
};

export function stopAmbient() {
  const { gain, nodes } = ambient;
  ambient.timers.forEach(clearInterval);
  Object.assign(ambient, { on: false, nodes: [], gain: null, timers: [] });
  if (gain) {
    try {
      const now = context.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0, now + FADE_OUT);
    } catch {}
    setTimeout(
      () => {
        nodes.forEach((node) => {
          try {
            node.stop();
          } catch {}
        });
        gain.disconnect();
      },
      FADE_OUT * 1000 + 100,
    );
  }
  ambient.element?.pause();
}

function playCustomTrack() {
  if (!customTrack.url) return;
  ambient.on = true;
  ambient.element ||= new Audio();
  if (ambient.element.src !== customTrack.url) ambient.element.src = customTrack.url;
  ambient.element.loop = true;
  ambient.element.volume = app.settings.ambVol;
  ambient.element.play().catch(() => {});
}

function playScene(kind) {
  const scene = SCENES[kind];
  if (!scene) return;
  try {
    context = audioContext();
    const output = gainNode(0);
    output.connect(audioOutput());
    output.gain.linearRampToValueAtTime(app.settings.ambVol * LEVEL, context.currentTime + FADE_IN);
    ambient.gain = output;
    ambient.on = true;
    scene(output);
  } catch {
    ambient.on = false;
  }
}

export function startAmbient() {
  stopAmbient();
  const kind = app.settings.amb;
  if (kind === 'file') playCustomTrack();
  else playScene(kind);
}

export function wantsAmbient() {
  const { settings, timer } = app;
  return settings.amb !== 'none' && isRunning() && (timer.mode === 'focus' || !settings.ambFocus);
}

function endPreview() {
  clearTimeout(ambient.previewTimer);
  ambient.previewTimer = 0;
}

export function syncAmbient(force) {
  const wanted = wantsAmbient();
  const previewing = ambient.previewTimer !== 0 && app.settings.amb !== 'none';
  if (force) endPreview();
  else if (wanted === ambient.on || (previewing && !wanted)) return;
  if (wanted) startAmbient();
  else stopAmbient();
}

export function previewAmbient() {
  if (wantsAmbient()) {
    syncAmbient(true);
    return;
  }
  endPreview();
  startAmbient();
  ambient.previewTimer = setTimeout(() => {
    ambient.previewTimer = 0;
    syncAmbient();
  }, PREVIEW_TIME);
}

export function setAmbientVolume(volume) {
  if (ambient.gain) {
    ambient.gain.gain.cancelScheduledValues(context.currentTime);
    ambient.gain.gain.setTargetAtTime(volume * LEVEL, context.currentTime, 0.05);
  }
  if (ambient.element) ambient.element.volume = volume;
}
