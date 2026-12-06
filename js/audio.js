// Chuông báo và âm thanh nền tổng hợp bằng Web Audio
import { app, $ } from './store.js';
import { mpShow, ytCmd, ytParse } from './youtube.js';

let ac, master;
const ctx = () => {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    comp.connect(ac.destination);
    master = comp;
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
};

const tone = (f, t, d, type = 'triangle', v = app.cfg.vol) => {
  const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + t;
  o.type = type; o.frequency.value = f; o.connect(g); g.connect(master);
  g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(.3 * v, s + .008); g.gain.exponentialRampToValueAtTime(.0001, s + d);
  o.start(s); o.stop(s + d + .05);
};
// chuông kim loại: các hoạ âm lệch tần số, tắt dần khác nhau
function bell(f, t, v, decay) {
  const s = ac.currentTime + t;
  for (const [r, a] of [[1, 1], [2.76, .4], [5.4, .2], [8.93, .1], [.5, .25]]) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.value = f * r;
    g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(a * v * .3, s + .004); g.gain.exponentialRampToValueAtTime(.0001, s + decay / Math.sqrt(r));
    o.connect(g); g.connect(master); o.start(s); o.stop(s + decay + .1);
  }
}
export function ring() {
  try { ctx(); } catch { return; }
  const v = app.cfg.vol;
  switch (app.cfg.sound) {
    case 'bell': bell(880, 0, v, 2.6); bell(880, .9, v, 2.6); bell(1318.5, 1.8, v, 3.6); break;
    case 'digital': for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) tone(1760, j + i * .13, .08, 'triangle', v); break;
    case 'soft': [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => bell(f, i * .3, v * .7, 3.2)); break;
  }
}

// ---- nhiễu: bộ đệm 10 giây, nối vòng lặp mượt bằng crossfade ----
const NB = {};
function noise(kind) {
  if (NB[kind]) return NB[kind];
  const sr = ac.sampleRate, n = sr * 10, F = sr, b = ac.createBuffer(2, n, sr);
  for (let ch = 0; ch < 2; ch++) {
    const x = new Float32Array(n + F);
    let l = 0, b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < n + F; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'brown') { l = (l + .02 * w) / 1.02; x[i] = l * 3.5; }
      else if (kind === 'pink') {
        b0 = .99886 * b0 + w * .0555179; b1 = .99332 * b1 + w * .0750759; b2 = .969 * b2 + w * .153852;
        b3 = .8665 * b3 + w * .3104856; b4 = .55 * b4 + w * .5329522; b5 = -.7616 * b5 - w * .016898;
        x[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * .5362) * .11; b6 = w * .115926;
      } else x[i] = w * .3;
    }
    const d = b.getChannelData(ch);
    for (let i = 0; i < n; i++) d[i] = x[i];
    for (let i = 0; i < F; i++) { const a = i / F; d[i] = x[i] * Math.sqrt(a) + x[n + i] * Math.sqrt(1 - a); }
  }
  return (NB[kind] = b);
}

export const A = { on: false, nodes: [], g: null, tm: [], el: null, url: '', name: '', ytOn: false, pv: 0 };
const gN = (v) => { const g = ac.createGain(); g.gain.value = v; return g; };
const flt = (type, f, q = .7) => { const x = ac.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; };
const chain = (...n) => { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[0]; };
const src = (k) => { const s = ac.createBufferSource(); s.buffer = noise(k); s.loop = true; s.start(0, Math.random() * 9); A.nodes.push(s); return s; };
const lfo = (p, rate, depth, base) => { p.value = base; const o = ac.createOscillator(), g = gN(depth); o.frequency.value = rate; o.connect(g); g.connect(p); o.start(); A.nodes.push(o); };
function burst(t, f, q, v, d, dest) {
  const s = ac.createBufferSource(), g = ac.createGain();
  s.buffer = noise('white');
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .002); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  chain(s, flt('bandpass', f, q), g, dest); s.start(t, Math.random() * 9, d + .05);
}
// lên lịch sự kiện ngẫu nhiên trước 1.5s, ổn định cả khi tab bị giảm tốc
function sched(fn) {
  let nx = ac.currentTime + .1;
  const run = () => { const u = ac.currentTime + 1.5; if (nx < ac.currentTime) nx = ac.currentTime + .05; while (nx < u) nx += fn(nx); };
  run(); A.tm.push(setInterval(run, 400));
}
const BUILD = {
  white: (G) => chain(src('white'), flt('lowpass', 8000), gN(.7), G),
  pink: (G) => chain(src('pink'), gN(1), G),
  brown: (G) => chain(src('brown'), flt('lowpass', 900), gN(1.1), G),
  rain: (G) => {
    const a = gN(.6);
    chain(src('pink'), flt('highpass', 600), flt('lowpass', 7500), a, G); lfo(a.gain, .11, .12, .6);
    chain(src('brown'), flt('lowpass', 350), gN(.55), G);
    sched((t) => { burst(t, 2200 + Math.random() * 4500, 5, .04 + Math.random() * .12, .02 + Math.random() * .05, G); return .008 + Math.random() * .05; });
  },
  ocean: (G) => {
    const lp = flt('lowpass', 600), a = gN(.5), b = gN(.15);
    chain(src('brown'), lp, a, G); lfo(lp.frequency, .075, 450, 700); lfo(a.gain, .075, .45, .55);
    chain(src('pink'), flt('highpass', 1500), b, G); lfo(b.gain, .075, .14, .15);
  },
  fire: (G) => {
    chain(src('brown'), flt('lowpass', 450), gN(.8), G);
    chain(src('pink'), flt('bandpass', 900, .5), gN(.12), G);
    sched((t) => {
      const n = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) burst(t + i * .014, 1400 + Math.random() * 3800, 2.5, .15 + Math.random() * .45, .006 + Math.random() * .02, G);
      return .04 + Math.random() * .4;
    });
  },
  tick: (G) => { let k = 0; sched((t) => { const hi = k++ % 2 === 0; burst(t, hi ? 2600 : 1900, 9, .6, .035, G); burst(t, hi ? 900 : 700, 4, .25, .05, G); return 1; }); },
};

export function ambStop() {
  if (A.ytOn) { ytCmd('pauseVideo'); A.ytOn = false; $('#mp').classList.remove('play'); }
  const g = A.g, ns = A.nodes;
  A.tm.forEach(clearInterval); A.tm = []; A.nodes = []; A.g = null;
  if (g) {
    try { const n = ac.currentTime; g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(g.gain.value, n); g.gain.linearRampToValueAtTime(0, n + .4); } catch { /* */ }
    setTimeout(() => { ns.forEach((x) => { try { x.stop(); } catch { /* */ } }); try { g.disconnect(); } catch { /* */ } }, 500);
  }
  if (A.el) A.el.pause();
  A.on = false;
}
export function ambStart() {
  ambStop();
  const k = app.cfg.amb;
  if (k === 'none') return;
  A.on = true;
  if (k === 'yt') {
    if (!ytParse(app.cfg.yt)) { A.on = false; return; }
    mpShow(true); A.ytOn = true; ytCmd('playVideo'); $('#mp').classList.add('play'); return;
  }
  if (k === 'file') {
    if (!A.url) { A.on = false; return; }
    A.el = A.el || new Audio();
    if (A.el.src !== A.url) A.el.src = A.url;
    A.el.loop = true; A.el.volume = app.cfg.ambVol; A.el.play().catch(() => {});
    return;
  }
  try {
    ctx();
    const G = gN(0); G.connect(master); A.g = G;
    G.gain.linearRampToValueAtTime(app.cfg.ambVol * .8, ac.currentTime + 1.2);
    BUILD[k](G);
  } catch { A.on = false; }
}
export const ambWant = () => {
  const { cfg, S } = app;
  return cfg.amb !== 'none' && S.st === 'running' && (S.mode === 'focus' || !cfg.ambFocus);
};
export function ambSync(force) {
  const w = ambWant();
  if (force || w !== A.on) w ? ambStart() : ambStop();
  $('#ambB').setAttribute('aria-pressed', A.on);
}
// nghe thử 3 giây khi đổi loại âm lúc chưa chạy
export function preview() {
  if (app.cfg.amb === 'yt') { mpShow(true); return ambSync(true); }
  if (ambWant()) return ambSync(true);
  ambStart(); clearTimeout(A.pv); A.pv = setTimeout(() => ambSync(), 3000);
}
export function setAmbVol(v) {
  if (A.g) { A.g.gain.cancelScheduledValues(ac.currentTime); A.g.gain.setTargetAtTime(v * .8, ac.currentTime, .05); }
  if (A.el) A.el.volume = v;
}

// ---- file nhạc của người dùng, lưu trong IndexedDB ----
const idb = (mode, fn) => new Promise((res, rej) => {
  try {
    const r = indexedDB.open('pomo', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('f');
    r.onerror = () => rej();
    r.onsuccess = () => { const tx = r.result.transaction('f', mode), q = fn(tx.objectStore('f')); tx.oncomplete = () => res(q.result); tx.onerror = () => rej(); };
  } catch (e) { rej(e); }
});
export function setFile(f, persist) {
  if (A.url) URL.revokeObjectURL(A.url);
  A.url = URL.createObjectURL(f); A.name = f.name || 'File của bạn';
  if (persist) idb('readwrite', (s) => s.put(f, 'amb')).catch(() => {});
}
export const loadFile = () => idb('readonly', (s) => s.get('amb')).then((f) => { if (f) setFile(f); return !!f; }).catch(() => false);
