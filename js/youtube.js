// Cửa sổ YouTube nhỏ: nhúng video/playlist, điều khiển qua postMessage, kéo thả
import { app, $, save, emit } from './store.js';
import { A, ambStop, ambWant } from './audio.js';
import { openSet, renderChips } from './ui.js';

export function ytParse(u) {
  try {
    const x = new URL(u), h = x.hostname.replace(/^(www|m|music)\./, '');
    if (h !== 'youtube.com' && h !== 'youtu.be') return null;
    let id = h === 'youtu.be' ? x.pathname.slice(1) : x.searchParams.get('v');
    const m = x.pathname.match(/\/(shorts|embed|live)\/([\w-]{6,})/);
    if (m) id = m[2];
    if (id && !/^[\w-]{6,}$/.test(id)) id = null;
    const L = x.searchParams.get('list');
    return id || L ? { id, L } : null;
  } catch { return null; }
}
const ytSrc = (p, auto) => {
  const o = location.origin && location.origin !== 'null' ? '&origin=' + encodeURIComponent(location.origin) : '';
  return 'https://www.youtube.com/embed/' + (p.id || 'videoseries') + '?enablejsapi=1&playsinline=1&rel=0' + (auto ? '&autoplay=1' : '') + (p.L ? '&list=' + encodeURIComponent(p.L) : '') + o;
};
export const ytCmd = (f) => { try { $('#ytf').contentWindow.postMessage(JSON.stringify({ event: 'command', func: f, args: [] }), '*'); } catch { /* */ } };

export function mpShow(auto) {
  const p = ytParse(app.cfg.yt);
  if (!p) { openSet(true); $('#yt').focus(); return; }
  const f = $('#ytf');
  $('#mp').hidden = false;
  if (f.dataset.key !== app.cfg.yt) { f.dataset.key = app.cfg.yt; $('#mpf').hidden = true; f.src = ytSrc(p, auto); }
}

export function initYT() {
  const mp = $('#mp'), h = $('#mph');
  $('#ytf').addEventListener('load', () => { if (A.ytOn) setTimeout(() => ytCmd('playVideo'), 700); });
  // trang chặn nhúng (vd. khung xem của claude.ai) → hiện nút mở tab mới
  document.addEventListener('securitypolicyviolation', (e) => { if (/youtube/i.test(e.blockedURI || '')) $('#mpf').hidden = false; });
  $('#mpMin').onclick = () => mp.classList.toggle('min');
  $('#mpX').onclick = () => {
    if (app.cfg.amb === 'yt') { app.cfg.amb = 'none'; save(); renderChips(); }
    ambStop(); mp.hidden = true; emit();
  };
  $('#ytPlay').onclick = () => {
    if (!ytParse(app.cfg.yt)) { $('#yt').focus(); return; }
    app.cfg.amb = 'yt'; save(); renderChips(); openSet(false);
    mpShow(true); A.ytOn = true; A.on = ambWant(); mp.classList.add('play'); ytCmd('playVideo'); emit();
  };
  // kéo thả trên máy tính
  let dx = 0, dy = 0, on = false;
  h.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button') || innerWidth <= 600) return;
    const r = mp.getBoundingClientRect(); dx = e.clientX - r.left; dy = e.clientY - r.top; on = true;
    mp.classList.add('drag'); h.setPointerCapture(e.pointerId);
  });
  h.addEventListener('pointermove', (e) => {
    if (!on) return;
    const x = Math.min(innerWidth - mp.offsetWidth - 8, Math.max(8, e.clientX - dx));
    const y = Math.min(innerHeight - mp.offsetHeight - 8, Math.max(8, e.clientY - dy));
    Object.assign(mp.style, { left: x + 'px', top: y + 'px', right: 'auto', bottom: 'auto' });
  });
  h.addEventListener('pointerup', () => { on = false; mp.classList.remove('drag'); });
}
