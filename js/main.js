// Khởi động: nạp dữ liệu, gắn sự kiện, nhịp chạy, phím tắt, PWA
import { app, $, init, onChange } from './store.js';
import { setMode, toggle, finish, wake, away } from './timer.js';
import { loadFile } from './audio.js';
import { initPlayer, userToggle, next, prev } from './music.js';
import { initMusicUI, openMusic } from './musicui.js';
import { initUI, draw, tick, renderChips, openSet, zen, toggleAmb, guarded } from './ui.js';
import { pipSupported, togglePip } from './pip.js';

init();
onChange(draw);
initUI();
initPlayer();
initMusicUI();
loadFile().then((ok) => ok && renderChips());

if (pipSupported()) { $('#pipB').hidden = false; $('#pipB').onclick = togglePip; }

document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  clearInterval(away.blink); away.blink = 0;
  tick();
  if (app.S.st === 'running') wake(true);
});

// phím tắt
const sw = (m) => { if (app.S.mode !== m) guarded('Đã chuyển chế độ', () => setMode(m, false)); };
document.addEventListener('keydown', (e) => {
  const B = document.body;
  if (e.key === 'Escape') { if (B.classList.contains('mus-on')) openMusic(false); else if (B.classList.contains('set')) openSet(false); else B.classList.remove('zen'); return; }
  if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.target.isContentEditable || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || B.classList.contains('set') || $('#keys').open) return;
  // Space/Enter trên nút đang được chọn bằng bàn phím: để trình duyệt bấm nút đó
  if ((e.key === ' ' || e.key === 'Enter') && e.target.closest('button, a, summary, [role=switch], [role=tab]')) return;
  const mk = { k: userToggle, '.': () => next(), ',': prev, l: () => openMusic(!B.classList.contains('mus-on')) }[e.key.toLowerCase()];
  if (mk) { e.preventDefault(); mk(); return; }
  if (B.classList.contains('mus-on')) return;
  const k = e.key.toLowerCase();
  const act = {
    ' ': () => { toggle(); },
    r: () => guarded('Đã đặt lại', () => setMode(app.S.mode, false)),
    s: () => guarded('Đã bỏ qua phiên', () => finish(true), true),
    f: zen,
    m: toggleAmb,
    p: () => pipSupported() && togglePip(),
    n: () => $('#tin').focus(),
    '?': () => $('#keys').showModal(),
    1: () => sw('focus'),
    2: () => sw('short'),
    3: () => sw('long'),
  }[k];
  if (act) { e.preventDefault(); act(); }
});

// nhịp 250ms trong Worker: không bị trình duyệt làm chậm khi ở tab khác
try {
  const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),250)'], { type: 'text/javascript' })));
  w.onmessage = tick;
} catch { setInterval(tick, 250); }

$('#ring').style.strokeDasharray = 2 * Math.PI * 92;
renderChips();
draw();

// cài như ứng dụng + chạy offline (chỉ trên https, vd. GitHub Pages)
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
