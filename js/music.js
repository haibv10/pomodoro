// Trình phát nhạc YouTube: hàng chờ, trộn, lặp, thanh Đang phát, Media Session
import { app, $, save, esc, p2 } from './store.js';
import { toast } from './fx.js';
import { start as tStart, pause as tPause } from './timer.js';

const M = () => app.music;
const okId = (id) => /^[\w-]{11}$/.test(id) ? id : '';
export const thumb = (id, q = 'mqdefault') => `https://i.ytimg.com/vi/${okId(id)}/${q}.jpg`;
export const cur = () => M().queue[M().idx] || null;
export const fmtS = (s) => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return (h ? h + ':' + p2(m) : m) + ':' + p2(s % 60); };

// want: người dùng có muốn nhạc đang phát không. YouTube đôi khi bỏ qua lệnh dừng khi bài
// đang tải rồi vẫn tự phát, nên mọi trạng thái 'đang phát' trái với want đều bị dừng lại.
let P = null, ready = false, api = 'idle', pending = null, state = -1, seeking = false, want = false, closed = false;
const listeners = [];
export const onMusic = (f) => listeners.push(f);
const notify = () => listeners.forEach((f) => f());
export const playing = () => want && (state === 1 || state === 3);

// ---- nạp YouTube IFrame API khi cần ----
function loadAPI() {
  if (api !== 'idle') return;
  api = 'loading';
  window.onYouTubeIframeAPIReady = () => {
    api = 'ready';
    const vars = { playsinline: 1, rel: 0, modestbranding: 1, iv_load_policy: 3, controls: 0, disablekb: 1, fs: 0 };
    if (location.origin && location.origin !== 'null') vars.origin = location.origin;
    P = new window.YT.Player('ytp', {
      width: '100%', height: '100%', playerVars: vars,
      events: {
        onReady: () => { ready = true; P.setVolume(M().vol); const f = pending; pending = null; f && f(); },
        onStateChange: (e) => onState(e.data),
        onError: () => { toast('Bài này không phát được, chuyển bài'); setTimeout(() => next(true), 1200); },
      },
    });
  };
  const s = document.createElement('script');
  s.src = 'https://www.youtube.com/iframe_api';
  s.onerror = blocked;
  document.head.appendChild(s);
}
document.addEventListener('securitypolicyviolation', (e) => { if (/youtube/i.test(e.blockedURI || '')) blocked(); });
function blocked() {
  api = 'blocked';
  if (state === 3) { state = -1; renderBar(); }
  $('#vblock').hidden = false;
  const t = cur();
  $('#vOpen').href = t ? 'https://www.youtube.com/watch?v=' + t.id : 'https://www.youtube.com';
}
const withP = (f) => { if (ready) f(); else { pending = f; loadAPI(); } };

function onState(s) {
  state = s;
  if ((s === 1 || s === 3) && !want) { closed ? P.stopVideo() : P.pauseVideo(); if (s === 1) return; }
  if (s === 0 && want) next(true);
  if (s === 1) {
    const t = cur(), d = P.getVideoData?.();
    if (t && d && d.title && !t.title) { t.title = d.title; t.author = d.author || ''; save(); }
  }
  renderBar(); notify();
}

// ---- điều khiển ----
export function playIdx(i) {
  const m = M();
  if (i < 0 || i >= m.queue.length) return;
  m.idx = i; want = true; closed = false;
  const t = cur();
  m.recent = [t, ...m.recent.filter((x) => x.id !== t.id)].slice(0, 20);
  showBar();
  if (api === 'blocked') blocked();
  withP(() => P.loadVideoById(t.id));
  state = 3; save(); renderBar(); mediaMeta(); notify();
}
export function playNow(items, start = 0, src = '') {
  if (!items.length) return;
  M().queue = items.map((x) => ({ id: x.id, title: x.title || '', author: x.author || '' }));
  M().src = src;
  playIdx(start);
}
export function enqueue(item, nextUp) {
  const m = M();
  if (!m.queue.length || m.idx < 0) return playNow([item]);
  m.queue.splice(nextUp ? m.idx + 1 : m.queue.length, 0, { id: item.id, title: item.title || '', author: item.author || '' });
  save(); notify();
}
export function next(auto) {
  const m = M(), n = m.queue.length;
  if (!n) return;
  if (auto && m.repeat === 'one') { want = true; withP(() => { P.seekTo(0, true); P.playVideo(); }); return; }
  let i = m.shuffle && n > 1 ? (m.idx + 1 + Math.floor(Math.random() * (n - 1))) % n : m.idx + 1;
  if (i >= n) { if (m.repeat === 'all' || !auto) i = 0; else { state = 0; renderBar(); return; } }
  playIdx(i);
}
export function prev() {
  const m = M();
  if (ready && P.getCurrentTime() > 3) { P.seekTo(0, true); return; }
  playIdx(m.idx > 0 ? m.idx - 1 : m.queue.length - 1);
}
export const play = () => { if (cur()) { want = true; withP(() => P.playVideo()); } };
export function pause() {
  want = false;
  if (ready) P.pauseVideo();
  else { pending = null; if (state === 3) { state = -1; renderBar(); notify(); } } // chưa nạp xong: huỷ lệnh phát đang chờ
}
export function togglePlay() {
  if (!cur()) return;
  if (playing()) pause();
  else if (!ready || state === 0 || state === -1 || state === 5) playIdx(M().idx);
  else play();
}
export function setVol(v) { M().vol = v; if (ready) { P.setVolume(v); if (v > 0) P.unMute(); } save(); }
export function removeAt(i) {
  const m = M();
  m.queue.splice(i, 1);
  if (i < m.idx) m.idx--;
  else if (i === m.idx) { if (m.queue.length) playIdx(Math.min(i, m.queue.length - 1)); else stop(); }
  save(); notify();
}
export function stop() {
  want = false; closed = true; pending = null;
  if (ready) P.stopVideo();
  state = -1;
  M().idx = -1; save(); // đã tắt trình phát: phiên sau không tự mở lại
  $('#np').hidden = true; $('#vbox').hidden = true; $('#vbox').classList.remove('big');
  document.body.classList.remove('np-on');
  notify();
}

// ---- đồng bộ hai chiều với đồng hồ ----
// Đồng hồ → nhạc: bắt đầu phiên tập trung thì phát, dừng/hết phiên thì dừng,
// giờ nghỉ theo breakMode ('pause' | 'play' | 'list').
// Nhạc → đồng hồ: nút phát/dừng trên thanh nhạc, phím K, phím media.
let lastKey = '', driving = false;
function resume() {
  if (!cur()) return;
  if (!ready || state === 0 || state === -1 || state === 5) playIdx(M().idx); else { want = true; P.playVideo(); }
}
export function onTimer(mode, running, force) {
  const m = M();
  if (!m.sync) { lastKey = ''; return; }
  const key = mode + running + m.breakMode + m.focusList + m.breakList;
  if (key === lastKey && !force) return;
  lastKey = key;
  if (driving) return; // thao tác đến từ nút nhạc, nhạc đã tự xử lý
  const focus = mode === 'focus', listMode = !focus && m.breakMode === 'list';
  if (!running || (!focus && m.breakMode === 'pause')) { pause(); return; }
  const lid = focus ? m.focusList : listMode ? m.breakList : '';
  const L = m.lists.find((l) => l.id === lid);
  if (L && L.items.length) { if (m.src !== lid) return playNow(L.items, m.shuffle ? Math.floor(Math.random() * L.items.length) : 0, lid); }
  else if (listMode) { pause(); return; }
  if (!playing()) resume();
}
const drive = (f) => { driving = true; try { f(); } finally { driving = false; } };
export function userToggle() {
  const m = M(), S = app.S;
  if (!cur()) return;
  if (playing()) { pause(); if (m.sync && S.st === 'running') drive(tPause); return; }
  togglePlay();
  if (m.sync && S.st !== 'running' && (S.mode === 'focus' || m.breakMode !== 'pause')) drive(tStart);
}
export function setSync(on) {
  M().sync = on; save(); renderBar();
  toast(on ? 'Nhạc đồng bộ với đồng hồ' : 'Nhạc chạy độc lập');
  if (on) onTimer(app.S.mode, app.S.st === 'running', true);
}

// ---- thanh Đang phát ----
function showBar() {
  if (!$('#np').hidden) return;
  $('#np').hidden = false; $('#vbox').hidden = false;
  document.body.classList.add('np-on');
}
const IC = {
  play: '<svg class="i" viewBox="0 0 24 24"><path d="m7 4 13 8-13 8z" fill="currentColor"/></svg>',
  pause: '<svg class="i" viewBox="0 0 24 24"><path d="M7 4h3.5v16H7zM13.5 4H17v16h-3.5z" fill="currentColor" stroke="none"/></svg>',
};
export function renderBar() {
  const t = cur(), m = M();
  if (!t) return;
  $('#npT').textContent = t.title || 'YouTube';
  $('#npA').textContent = t.author || '';
  $('#npT').title = t.title || '';
  $('#vbox').style.backgroundImage = `url("${thumb(t.id)}")`;
  const pb = $('#npPlay');
  const isP = playing();
  if (pb.dataset.p !== String(isP)) { pb.dataset.p = isP; pb.innerHTML = isP ? IC.pause : IC.play; pb.setAttribute('aria-label', isP ? 'Tạm dừng nhạc' : 'Phát nhạc'); }
  $('#npShuf').setAttribute('aria-pressed', m.shuffle);
  $('#npRep').setAttribute('aria-pressed', m.repeat !== 'off');
  $('#npRep').dataset.one = m.repeat === 'one';
  $('#npSync').setAttribute('aria-pressed', !!m.sync);
  $('#np').classList.toggle('playing', isP);
  pb.classList.toggle('buf', state === 3);
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = isP ? 'playing' : 'paused';
}
export function tickMusic() {
  if (!ready || $('#np').hidden || seeking) return;
  const c = P.getCurrentTime?.() || 0, d = P.getDuration?.() || 0, live = d === 0 || cur()?.live;
  $('#npCur').textContent = fmtS(c);
  $('#npDur').textContent = live ? 'LIVE' : fmtS(d);
  const f = d ? c / d : 0;
  $('#npSeek').disabled = live;
  $('#npSeek').value = Math.round(f * 1000);
  $('#npSeek').style.setProperty('--f', f * 100 + '%');
  $('#npLine').style.width = f * 100 + '%';
}

function mediaMeta() {
  const t = cur();
  if (!t || !('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({ title: t.title || 'YouTube', artist: t.author || '', artwork: [{ src: thumb(t.id), sizes: '320x180', type: 'image/jpeg' }, { src: thumb(t.id, 'hqdefault'), sizes: '480x360', type: 'image/jpeg' }] });
    for (const [a, f] of [['play', () => !playing() && userToggle()], ['pause', () => playing() && userToggle()], ['nexttrack', () => next()], ['previoustrack', prev]]) navigator.mediaSession.setActionHandler(a, f);
  } catch { /* */ }
}


export function initPlayer() {
  $('#npPlay').onclick = userToggle;
  $('#npSync').onclick = () => setSync(!M().sync);
  $('#npNext').onclick = () => next();
  $('#npPrev').onclick = prev;
  $('#npShuf').onclick = () => { M().shuffle = !M().shuffle; save(); renderBar(); toast(M().shuffle ? 'Trộn bài: bật' : 'Trộn bài: tắt'); };
  $('#npRep').onclick = () => { const m = M(); m.repeat = { off: 'all', all: 'one', one: 'off' }[m.repeat]; save(); renderBar(); toast({ off: 'Lặp: tắt', all: 'Lặp cả danh sách', one: 'Lặp 1 bài' }[m.repeat]); };
  const sk = $('#npSeek');
  sk.addEventListener('input', () => { seeking = true; sk.style.setProperty('--f', sk.value / 10 + '%'); if (ready) $('#npCur').textContent = fmtS((sk.value / 1000) * P.getDuration()); });
  sk.addEventListener('change', () => { if (ready) P.seekTo((sk.value / 1000) * P.getDuration(), true); seeking = false; });
  const vol = $('#npVol');
  vol.value = M().vol; vol.style.setProperty('--f', M().vol + '%');
  vol.oninput = () => { setVol(+vol.value); vol.style.setProperty('--f', vol.value + '%'); };
  $('#npMute').onclick = () => { const v = M().vol ? 0 : (M().lastVol || 70); if (M().vol) M().lastVol = M().vol; vol.value = v; vol.oninput(); };
  const vb = $('#vbox');
  let saved = null;
  const clearPos = () => { vb.style.removeProperty('left'); vb.style.removeProperty('top'); vb.style.removeProperty('bottom'); vb.style.removeProperty('--w'); };
  const big = () => {
    const on = vb.classList.toggle('big');
    $('#npBig').setAttribute('aria-pressed', on);
    clearPos();
    if (on && saved) { vb.style.setProperty('--w', saved.w); Object.assign(vb.style, { left: saved.l, top: saved.t, bottom: 'auto' }); fit(); }
  };
  $('#npBig').onclick = big; $('#vShrink').onclick = big; $('#vShield').onclick = big;
  // kéo thả + đổi kích thước video khi phóng to
  const cl = (v, a, b) => Math.min(Math.max(v, a), Math.max(a, b));
  let mode = null, moved = false, sx = 0, sy = 0, ox = 0, oy = 0, ow = 0;
  const fit = () => {
    if (!vb.classList.contains('big') || !vb.style.top) return;
    const w = Math.min(parseFloat(vb.style.getPropertyValue('--w')) || vb.offsetWidth, innerWidth - 16), h = w * .5625;
    vb.style.setProperty('--w', w + 'px');
    vb.style.left = cl(parseFloat(vb.style.left), 8, innerWidth - w - 8) + 'px';
    vb.style.top = cl(parseFloat(vb.style.top), 8, innerHeight - h - 8) + 'px';
  };
  const down = (m) => (e) => {
    if (e.target.closest('button') || !vb.classList.contains('big')) return;
    const r = vb.getBoundingClientRect();
    mode = m; moved = false; sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top; ow = r.width;
    vb.classList.add('drag'); e.currentTarget.setPointerCapture(e.pointerId); e.preventDefault();
  };
  const move = (e) => {
    if (!mode) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (!moved && Math.hypot(dx, dy) < 4) return; // ngưỡng: bấm nhầm không tính là kéo
    moved = true;
    if (mode === 'move') {
      const w = vb.offsetWidth, h = vb.offsetHeight;
      Object.assign(vb.style, { left: cl(ox + dx, 8, innerWidth - w - 8) + 'px', top: cl(oy + dy, 8, innerHeight - h - 8) + 'px', bottom: 'auto' });
    } else {
      const w = cl(ow + Math.max(dx, dy / .5625), 260, Math.min(innerWidth - ox - 8, (innerHeight - oy - 8) / .5625, 1280));
      vb.style.setProperty('--w', w + 'px');
      Object.assign(vb.style, { left: ox + 'px', top: oy + 'px', bottom: 'auto' });
    }
  };
  const up = () => { if (!mode) return; mode = null; vb.classList.remove('drag'); if (!moved || !vb.style.top) return; saved = { l: vb.style.left, t: vb.style.top, w: vb.style.getPropertyValue('--w') || vb.offsetWidth + 'px' }; };
  for (const [el, m] of [[$('#vGrip'), 'move'], [$('#vResize'), 'size']]) {
    el.addEventListener('pointerdown', down(m)); el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }
  $('#vGrip').addEventListener('dblclick', () => { saved = null; clearPos(); });
  addEventListener('resize', fit);
  document.querySelectorAll('#np .nb').forEach((b) => { b.title = b.getAttribute('aria-label'); });
  $('#npX').onclick = stop;
  $('#npQ').onclick = () => { const q = $('#qpop'); q.hidden = !q.hidden; if (!q.hidden) renderQueue(); };
  $('#qlist').onclick = (e) => {
    const li = e.target.closest('li');
    if (!li) return;
    const i = +li.dataset.i;
    if (e.target.closest('.del')) removeAt(i); else playIdx(i);
    renderQueue();
  };
  onMusic(() => { if (!$('#qpop').hidden) renderQueue(); });
  // khôi phục bài đang nghe dở (chưa tự phát)
  if (cur()) { showBar(); renderBar(); $('#npCur').textContent = '0:00'; }
}
export function renderQueue() {
  const m = M();
  $('#qlist').innerHTML = m.queue.map((t, i) => `<li data-i="${i}" class="${i === m.idx ? 'on' : ''}"><img src="${thumb(t.id, 'default')}" alt="" loading="lazy"><span class="t">${esc(t.title || 'YouTube')}<small>${esc(t.author || '')}</small></span><button class="del" aria-label="Bỏ khỏi hàng chờ"><svg class="i" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button></li>`).join('');
  $('#qlist li.on')?.scrollIntoView({ block: 'nearest' });
}
