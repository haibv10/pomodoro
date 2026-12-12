import { app } from '../core/store.js';
import { audioContext, audioOutput } from './context.js';

const PARTIALS = [
  [1, 1],
  [2.76, 0.4],
  [5.4, 0.2],
  [8.93, 0.1],
  [0.5, 0.25],
];
const SILENCE = 0.0001;

function voice(context, frequency, start, peak, attack, release, stopAt, type) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  if (type) oscillator.type = type;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(peak, start + attack);
  gain.gain.exponentialRampToValueAtTime(SILENCE, start + release);
  oscillator.connect(gain).connect(audioOutput());
  oscillator.start(start);
  oscillator.stop(stopAt);
}

function beep(context, frequency, offset, length, volume) {
  const start = context.currentTime + offset;
  voice(context, frequency, start, 0.3 * volume, 0.008, length, start + length + 0.05, 'triangle');
}

function strike(context, frequency, offset, volume, decay) {
  const start = context.currentTime + offset;
  for (const [ratio, amplitude] of PARTIALS) {
    voice(
      context,
      frequency * ratio,
      start,
      amplitude * volume * 0.3,
      0.004,
      decay / Math.sqrt(ratio),
      start + decay + 0.1,
    );
  }
}

const SOUNDS = {
  bell(context, volume) {
    strike(context, 880, 0, volume, 2.6);
    strike(context, 880, 0.9, volume, 2.6);
    strike(context, 1318.5, 1.8, volume, 3.6);
  },
  digital(context, volume) {
    for (let round = 0; round < 2; round++) {
      for (let beat = 0; beat < 4; beat++) beep(context, 1760, round + beat * 0.13, 0.08, volume);
    }
  },
  soft(context, volume) {
    [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) =>
      strike(context, frequency, index * 0.3, volume * 0.7, 3.2),
    );
  },
};

export function ring() {
  const sound = SOUNDS[app.settings.sound];
  if (!sound) return;
  try {
    sound(audioContext(), app.settings.vol);
  } catch {}
}
