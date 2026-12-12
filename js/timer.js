// Logic hẹn giờ: chế độ, bắt đầu/dừng, kết thúc phiên, thống kê
import { app, save, emit, dur, left, dk, MIN } from './store.js';
import { ring } from './audio.js';
import { celebrate, announce } from './fx.js';

let wl;
export async function wake(on) {
  try {
    if (on && !wl && navigator.wakeLock) { wl = await navigator.wakeLock.request('screen'); wl.addEventListener('release', () => { wl = null; }); }
    if (!on && wl) { wl.release(); wl = null; }
  } catch { /* không hỗ trợ */ }
}

// báo khi đang ở tab khác: tiêu đề nhấp nháy + thông báo hệ thống
export const away = { blink: 0 };
function alertAway(msg) {
  if (!document.hidden) return;
  clearInterval(away.blink);
  let on = 0;
  away.blink = setInterval(() => { document.title = (on ^= 1) ? '⏰ ' + msg : 'Pomodoro'; }, 800);
  try { if (app.cfg.notif && window.Notification && Notification.permission === 'granted') new Notification(msg, { icon: 'icons/icon-192.png' }); } catch { /* */ }
}

export function setMode(m, auto) {
  const S = app.S;
  S.mode = m; S.st = 'idle'; S.left = dur(m); S.started = 0;
  if (auto) start(); else { wake(false); save(); emit(); }
}
export function start() {
  const S = app.S;
  if (!S.started) S.started = Date.now();
  S.end = Date.now() + S.left; S.st = 'running';
  wake(true); save(); emit();
}
export function pause() {
  app.S.left = left(); app.S.st = 'paused';
  wake(false); save(); emit();
}
export const toggle = () => (app.S.st === 'running' ? pause() : start());

export function finish(skipped) {
  const { S, cfg } = app, now = Date.now(), D = dur(S.mode), t = app.tasks.find((t) => t.id === app.act);
  if (!skipped) {
    app.hist.push({ s: S.started || now - D, e: now, m: S.mode, t: S.mode === 'focus' && t ? t.n : '' });
    if (app.hist.length > 1000) app.hist = app.hist.slice(-1000);
    ring();
    alertAway(S.mode === 'focus' ? 'Hết giờ tập trung' : 'Hết giờ nghỉ');
    announce(S.mode === 'focus' ? 'Hết giờ tập trung, bắt đầu nghỉ' : 'Hết giờ nghỉ, quay lại tập trung');
    if (S.mode === 'focus') {
      const k = dk(new Date());
      app.log[k] = app.log[k] || { p: 0, m: 0 };
      app.log[k].p++; app.log[k].m += D / MIN;
      if (t) t.d++;
      celebrate(app.log[k].p === cfg.goal);
    }
  }
  if (S.mode === 'focus') { S.cyc++; setMode(S.cyc % cfg.every === 0 ? 'long' : 'short', cfg.autoB); }
  else { if (S.mode === 'long') S.cyc = 0; setMode('focus', cfg.autoF); }
}
