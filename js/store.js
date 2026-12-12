// Trạng thái ứng dụng, hằng số, lưu trữ và tiện ích chung
export const MIN = 60000;
const LS = 'pomo.v2';

export const DEF = {
  focus: 25, short: 5, long: 15, every: 4, goal: 8,
  sound: 'bell', vol: .6, autoB: true, autoF: false,
  amb: 'none', ambVol: .4, ambFocus: true, notif: false,
};
// [khoá, nhãn, min, max, bước, đơn vị]
export const STEP = [
  ['focus', 'Tập trung', 5, 180, 5, '′'],
  ['short', 'Nghỉ ngắn', 1, 30, 1, '′'],
  ['long', 'Nghỉ dài', 5, 60, 5, '′'],
  ['every', 'Nghỉ dài sau', 2, 8, 1, ' phiên'],
  ['goal', 'Mục tiêu / ngày', 1, 20, 1, ''],
];
export const PRE = [
  ['25 / 5', { focus: 25, short: 5, long: 15, every: 4 }],
  ['50 / 10', { focus: 50, short: 10, long: 20, every: 3 }],
  ['90 / 20', { focus: 90, short: 20, long: 30, every: 2 }],
];
export const BELL = [['bell', 'Chuông'], ['soft', 'Nhẹ'], ['digital', 'Điện tử'], ['none', 'Tắt']];
export const AMB = [['none', 'Tắt'], ['rain', 'Mưa'], ['ocean', 'Sóng biển'], ['fire', 'Lửa trại'], ['brown', 'Ồn nâu'], ['pink', 'Ồn hồng'], ['white', 'Ồn trắng'], ['tick', 'Tích tắc'], ['file', 'File của bạn']];
export const NAME = { focus: 'Tập trung', short: 'Nghỉ ngắn', long: 'Nghỉ dài' };
export const COLOR = { focus: '#c63a23', short: '#18699c', long: '#4b45b8' };

export const MDEF = { queue: [], idx: -1, src: '', shuffle: false, repeat: 'off', vol: 80, lastVol: 80, lists: [], focusList: '', breakList: '', sync: true, breakMode: 'pause', syncV: 2, recent: [], key: '' };

export const app = {
  cfg: { ...DEF },
  S: { mode: 'focus', st: 'idle', end: 0, left: DEF.focus * MIN, cyc: 0, started: 0 },
  tasks: [], act: null, log: {}, hist: [], notes: [],
  music: structuredClone(MDEF),
};

export function load(d) {
  app.cfg = { ...DEF, ...(d.cfg || {}) };
  Object.assign(app.S, d.S || {});
  app.tasks = d.tasks || [];
  app.act = d.act ?? app.tasks[0]?.id ?? null;
  app.log = d.log || {};
  app.hist = d.hist || [];
  app.notes = d.notes || [];
  app.music = { ...structuredClone(MDEF), ...(d.music || {}) };
  // bản cũ: đồng bộ mặc định tắt → bật lên, giờ nghỉ tạm dừng nhạc
  if (!app.music.syncV) Object.assign(app.music, { sync: true, breakMode: app.music.breakList ? 'list' : 'pause', syncV: 2 });
  if (app.cfg.amb === 'yt') app.cfg.amb = 'none';
  for (const [k, , lo, hi] of STEP) app.cfg[k] = Math.min(hi, Math.max(lo, Math.round(+app.cfg[k] || DEF[k])));
}

export function init() {
  try {
    const d = JSON.parse(localStorage.getItem(LS) || localStorage.getItem('pomo.v1') || 'null');
    if (d) load(d);
  } catch { /* bộ nhớ không khả dụng */ }
  if (app.S.st === 'idle') app.S.left = dur(app.S.mode);
}

let saveT;
export function save() {
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    try { localStorage.setItem(LS, JSON.stringify(snapshot(true))); } catch { /* đầy hoặc bị chặn */ }
  }, 120);
}
export const snapshot = (withState) => {
  const { cfg, S, tasks, act, log, hist, notes, music } = app;
  return withState ? { cfg, S, tasks, act, log, hist, notes, music } : { cfg, tasks, log, hist, notes, music };
};

// ---- bus đơn giản: yêu cầu vẽ lại ----
const subs = [];
export const onChange = (f) => subs.push(f);
export const emit = () => subs.forEach((f) => f());

// ---- tiện ích ----
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => r.querySelectorAll(s);
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const p2 = (n) => String(n).padStart(2, '0');
export const dk = (d) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
export const hm = (t) => { const d = new Date(t); return p2(d.getHours()) + ':' + p2(d.getMinutes()); };
export const fmt = (ms) => {
  const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return (h ? h + ':' + p2(m) : p2(m)) + ':' + p2(s % 60);
};
export const dur = (m) => app.cfg[m] * MIN;
export const left = () => (app.S.st === 'running' ? Math.max(0, app.S.end - Date.now()) : app.S.left);
export const restart = (el, c) => { el.classList.remove(c); void el.offsetWidth; el.classList.add(c); };
export const RM = matchMedia('(prefers-reduced-motion: reduce)');
