// Vẽ giao diện và gắn sự kiện
import { app, $, $$, esc, dk, hm, fmt, dur, left, save, emit, restart, load, snapshot, STEP, PRE, BELL, AMB, NAME, COLOR, MIN } from './store.js';
import { setMode, toggle, finish, away, wake } from './timer.js';
import { A, ambSync, preview, ring, setFile, setAmbVol } from './audio.js';
import { onTimer, tickMusic } from './music.js';
import { setTime, resetTime, favicon, bubbles, toast } from './fx.js';
import { updatePip } from './pip.js';

const C = 2 * Math.PI * 92;
const I = {
  play: '<svg class="i" viewBox="0 0 24 24"><path d="m6 4 14 8-14 8z"/></svg>',
  pause: '<svg class="i" viewBox="0 0 24 24"><path d="M7 4h3v16H7zM14 4h3v16h-3z"/></svg>',
  x: '<svg class="i" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>',
};
let lastM = null, lastP = null, newId = null;

// ---------- mỗi nhịp (250ms) ----------
export function tick() {
  const S = app.S;
  if (S.st === 'running' && left() <= 0) { finish(false); return; }
  const l = left(), t = fmt(l), fc = Math.min(1, Math.max(0, 1 - l / dur(S.mode)));
  favicon(fc, S.st === 'running');
  tickMusic();
  updatePip(false);
  if (!away.blink) document.title = (S.st === 'running' ? t + ' · ' : '') + NAME[S.mode];
  if (document.hidden) return;
  const a = (1 - fc) * 2 * Math.PI, tp = $('#tip'), T = $('#time');
  $('#ring').style.strokeDashoffset = C * fc;
  tp.setAttribute('cx', 100 + 92 * Math.cos(a)); tp.setAttribute('cy', 100 + 92 * Math.sin(a));
  setTime(T, t);
  T.classList.toggle('end', S.st === 'running' && l <= 10000);
  if (S.mode !== 'focus') {
    const ph = Date.now() % 10000;
    $('#lbl').textContent = S.st === 'running' ? (ph < 4000 ? 'Hít vào' : ph < 5000 ? 'Giữ' : 'Thở ra') : 'Thư giãn';
  }
}

const pill = () => {
  const b = $('.tab[aria-selected=true]');
  if (!b) return;
  const p = $('#pill');
  p.style.width = b.offsetWidth + 'px';
  p.style.transform = `translate(${b.offsetLeft}px,${b.offsetTop}px)`;
  if (!p.parentNode.classList.contains('ready')) requestAnimationFrame(() => requestAnimationFrame(() => p.parentNode.classList.add('ready')));
};

// ---------- hoàn tác: giữ lại trạng thái trước một thao tác làm mất dữ liệu ----------
// scope 'timer': đồng hồ + cài đặt; scope 'data': chỉ việc cần làm / ghi chú
const snapState = (scope) => structuredClone(scope === 'data' ? { tasks: app.tasks, notes: app.notes, act: app.act } : { S: app.S, cfg: app.cfg, log: app.log, hist: app.hist });
function restoreState(s, scope) {
  if (scope === 'data') { app.tasks = s.tasks; app.notes = s.notes; app.act = s.act; save(); emit(); return; }
  // phiên đã kết thúc trong lúc chờ hoàn tác thì giữ nguyên kết quả, không quay lại
  if (app.hist.length !== s.hist.length) { toast('Không hoàn tác được vì phiên đã kết thúc'); return; }
  Object.assign(app.S, s.S); app.cfg = s.cfg; app.log = s.log;
  if (app.S.st === 'running') { if (app.S.end <= Date.now()) app.S.end = Date.now() + 1000; wake(true); }
  save(); renderChips(); emit();
}
// chạy thao tác; nếu đang có phiên dở (hoặc force) thì cho phép hoàn tác
export function guarded(msg, fn, force, scope = 'timer') {
  const busy = force || app.S.st !== 'idle', s = busy && snapState(scope);
  fn();
  if (busy) toast(msg, () => restoreState(s, scope));
}

// ---------- vẽ lại khi trạng thái đổi ----------
export function draw() {
  const { S, cfg } = app, B = document.body, wasRun = B.classList.contains('run');
  B.dataset.m = S.mode;
  B.classList.toggle('run', S.st === 'running');
  B.classList.toggle('paused', S.st === 'paused');
  if (S.st === 'running' && !wasRun) $('#breath').style.animationDelay = -(Date.now() % 10000) / 1000 + 's';
  if (wasRun !== (S.st === 'running')) bubbles(S.st === 'running');
  if (lastM !== null && lastM !== S.mode) { resetTime(); restart($('#time'), 'swap'); }
  lastM = S.mode;
  $$('.tab').forEach((b) => b.setAttribute('aria-selected', b.dataset.mode === S.mode));
  pill();
  $('#go').innerHTML = S.st === 'running' ? I.pause + 'Dừng' : I.play + (S.st === 'paused' ? 'Tiếp' : 'Bắt đầu');
  const done = S.cyc % cfg.every;
  $('#dots').innerHTML = Array.from({ length: cfg.every }, (_, i) => `<i class="${i < done || (S.mode === 'long' && S.cyc) ? 'on' : ''}"></i>`).join('');
  const cur = app.tasks.find((t) => t.id === app.act);
  if (S.mode === 'focus') $('#lbl').textContent = cur ? cur.n : '';
  drawTasks(); drawToday(); drawNotes();
  $('meta[name=theme-color]').content = COLOR[S.mode];
  updatePip(true);
  onTimer(S.mode, S.st === 'running');
  ambSync(); tick();
}

function drawTasks() {
  const T = app.tasks;
  $('#tasks').innerHTML = !T.length ? '<li class="empty">Chưa có việc nào</li>' : T.map((t) => `<li data-id="${+t.id}" draggable="true" class="${t.id === app.act ? 'act' : ''} ${t.ok ? 'done' : ''} ${t.id === newId ? 'new' : ''}"><input type="checkbox" ${t.ok ? 'checked' : ''} aria-label="Xong"><span class="t">${esc(t.n)}</span><button class="est num" aria-label="Pomodoro đã làm trên dự kiến, bấm để tăng dự kiến">${+t.d || 0}/${+t.e || 1}</button><button class="del" aria-label="Xoá">${I.x}</button></li>`).join('');
}

function drawToday() {
  const { cfg, log, hist } = app, today = new Date(), L = log[dk(today)] || { p: 0, m: 0 };
  if (lastP !== null && L.p > lastP) { restart($('#sP'), 'bump'); restart($('#sM'), 'bump'); }
  lastP = L.p;
  $('#sP').textContent = +L.p || 0;
  $('#sG').textContent = '/ ' + cfg.goal + ' pomodoro';
  $('#sM').textContent = Math.round(L.m);
  let st = 0;
  for (const d = new Date(today); st < 3650; d.setDate(d.getDate() - 1)) { if (log[dk(d)]?.p) st++; else if (dk(d) !== dk(today)) break; }
  $('#sS').textContent = st;
  $('#goalBar').style.width = Math.min(100, (L.p / cfg.goal) * 100) + '%';
  // heatmap 20 tuần, cột = tuần, hàng = thứ (T2 → CN)
  const W = 20, wd = (today.getDay() + 6) % 7, startD = new Date(today);
  startD.setDate(today.getDate() - ((W - 1) * 7 + wd));
  let h = '';
  for (let i = 0; i < W * 7; i++) {
    const d = new Date(startD); d.setDate(startD.getDate() + i);
    const k = dk(d), p = +log[k]?.p || 0, r = p / cfg.goal;
    const lv = p === 0 ? 0 : r < .34 ? 1 : r < .67 ? 2 : r < 1 ? 3 : 4;
    h += `<i data-l="${lv}" class="${k === dk(today) ? 'today' : ''}${d > today ? ' fut' : ''}" title="${d.getDate()}/${d.getMonth() + 1}: ${p} pomodoro" style="animation-delay:${Math.floor(i / 7) * 12}ms"></i>`;
  }
  const heat = $('#heat'), days = Object.values(log).filter((x) => x.p > 0).length;
  heat.setAttribute('aria-label', `Biểu đồ 20 tuần gần đây: ${days} ngày có học, hôm nay ${L.p} pomodoro`);
  if (heat.dataset.sig !== h.length + ':' + JSON.stringify(log).length + cfg.goal) { heat.innerHTML = h; heat.dataset.sig = h.length + ':' + JSON.stringify(log).length + cfg.goal; }
  const th = hist.filter((x) => dk(new Date(x.e)) === dk(today)).reverse();
  $('#hist').innerHTML = th.map((x) => `<li><span class="num">${hm(x.s)}–${hm(x.e)}</span><span class="t"><i class="${x.m === 'focus' ? '' : 'b'}"></i>${x.m === 'focus' ? 'Tập trung' : 'Nghỉ'}${x.t ? ' · ' + esc(x.t) : ''}</span></li>`).join('');
}

function drawNotes() {
  $('#notes').innerHTML = app.notes.map((n, i) => `<li><span>${esc(n)}</span><button class="del" data-n="${i}" aria-label="Xoá">${I.x}</button></li>`).join('');
}

const presetOn = (i) => Object.entries(PRE[i][1]).every(([k, v]) => app.cfg[k] === v);
export function renderChips() {
  const { cfg } = app, N = window.Notification;
  $('#pres').innerHTML = PRE.map((p, i) => `<button class="chip num" data-pre="${i}" aria-pressed="${presetOn(i)}">${p[0]}</button>`).join('');
  $('#bells').innerHTML = BELL.map(([k, n]) => `<button class="chip" data-bell="${k}" aria-pressed="${cfg.sound === k}">${n}</button>`).join('');
  $('#ambs').innerHTML = AMB.map(([k, n]) => `<button class="chip" data-amb="${k}" aria-pressed="${cfg.amb === k}">${k === 'file' && A.name ? esc(A.name.length > 18 ? A.name.slice(0, 16) + '…' : A.name) : n}</button>`).join('');
  $('#steps').innerHTML = STEP.map(([k, n, , , , u]) => `<div class="stp" data-k="${k}"><span>${n}</span><button data-d="-1" aria-label="Giảm ${n}">−</button><output class="num">${cfg[k]}${u}</output><button data-d="1" aria-label="Tăng ${n}">+</button></div>`).join('');
  $$('.sw[data-k]').forEach((b) => b.setAttribute('aria-checked', !!cfg[b.dataset.k]));
  $('#notifB').setAttribute('aria-checked', !!(cfg.notif && N && N.permission === 'granted'));
  $$('[data-r]').forEach((r) => (r.value = cfg[r.dataset.r]));
}

let setOpener = null;
export function openSet(on) {
  if (on === document.body.classList.contains('set')) return;
  document.body.classList.toggle('set', on);
  $('#drawer').setAttribute('aria-hidden', !on);
  $('#drawer').inert = !on;
  // giữ Tab bên trong ngăn cài đặt
  $$('.hero, .band.hide-z, #np, #vbox').forEach((el) => (el.inert = on));
  if (on) { setOpener = document.activeElement; renderChips(); $('#closeSet').focus(); }
  else (setOpener && setOpener.isConnected ? setOpener : $('#openSet')).focus();
}

export function zen() {
  const on = document.body.classList.toggle('zen');
  try { on ? document.documentElement.requestFullscreen?.().catch(() => {}) : document.fullscreenElement && document.exitFullscreen().catch(() => {}); } catch { /* */ }
}

export function toggleAmb() {
  if (A.on) app.cfg.amb = 'none';
  else { if (app.cfg.amb === 'none') app.cfg.amb = 'rain'; preview(); }
  save(); renderChips(); emit();
  toast(app.cfg.amb === 'none' ? 'Âm nền: tắt' : 'Âm nền: ' + AMB.find((x) => x[0] === app.cfg.amb)[1]);
}

// ---------- sự kiện ----------
export function initUI() {
  $('#drawer').inert = true;
  $('#go').onclick = () => { toggle(); restart($('#go'), 'press'); };
  $('#reset').onclick = () => guarded('Đã đặt lại', () => setMode(app.S.mode, false));
  $('#skip').onclick = () => guarded('Đã bỏ qua phiên', () => finish(true), true);
  $('#zen').onclick = zen;
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) document.body.classList.remove('zen'); });
  $$('.tab').forEach((b) => (b.onclick = () => { if (app.S.mode !== b.dataset.mode) guarded('Đã chuyển sang ' + NAME[b.dataset.mode], () => setMode(b.dataset.mode, false)); }));
  addEventListener('resize', pill);
  document.fonts?.ready.then(() => { pill(); resetTime(); tick(); });
  $('#openSet').onclick = () => openSet(true);
  $('#closeSet').onclick = $('#scrim').onclick = () => openSet(false);

  // việc cần làm
  $('#addf').onsubmit = (e) => {
    e.preventDefault();
    const n = $('#tin').value.trim();
    if (!n) return;
    const t = { id: Date.now(), n, e: 1, d: 0, ok: false };
    app.tasks.push(t); newId = t.id;
    if (app.act == null) app.act = t.id;
    $('#tin').value = ''; save(); emit(); newId = null;
  };
  $('#tasks').onclick = (e) => {
    const li = e.target.closest('li');
    if (!li || !li.dataset.id) return;
    const id = +li.dataset.id, t = app.tasks.find((t) => t.id === id);
    if (e.target.closest('.del')) { guarded('Đã xoá “' + t.n + '”', () => { app.tasks = app.tasks.filter((x) => x.id !== id); if (app.act === id) app.act = app.tasks[0]?.id ?? null; save(); emit(); }, true, 'data'); return; }
    else if (e.target.closest('.est')) t.e = t.e >= 8 ? 1 : t.e + 1;
    else if (e.target.type === 'checkbox') t.ok = e.target.checked;
    else app.act = id;
    save(); emit();
  };
  // kéo thả sắp xếp việc
  let dragId = null;
  const list = $('#tasks');
  list.addEventListener('dragstart', (e) => { const li = e.target.closest('li'); dragId = +li.dataset.id; li.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; });
  list.addEventListener('dragover', (e) => { e.preventDefault(); $$('#tasks li.over').forEach((x) => x.classList.remove('over')); e.target.closest('li')?.classList.add('over'); });
  list.addEventListener('dragend', () => { dragId = null; $$('#tasks li').forEach((x) => x.classList.remove('drag', 'over')); });
  list.addEventListener('drop', (e) => {
    e.preventDefault();
    const li = e.target.closest('li');
    if (!li || dragId == null) return;
    const T = app.tasks, from = T.findIndex((t) => t.id === dragId), to = T.findIndex((t) => t.id === +li.dataset.id);
    if (from < 0 || to < 0 || from === to) return;
    T.splice(to, 0, T.splice(from, 1)[0]); save(); emit();
  });

  // ghi chú
  $('#notef').onsubmit = (e) => { e.preventDefault(); const n = $('#nin').value.trim(); if (!n) return; app.notes.unshift(n); $('#nin').value = ''; save(); emit(); };
  $('#notes').onclick = (e) => { const b = e.target.closest('[data-n]'); if (b) guarded('Đã xoá ghi chú', () => { app.notes.splice(+b.dataset.n, 1); save(); emit(); }, true, 'data'); };
  let nc = 0;
  $('#nClr').onclick = () => {
    if (!app.notes.length) return;
    const b = $('#nClr');
    if (Date.now() - nc < 2500) { guarded('Đã xoá hết ghi chú', () => { app.notes = []; save(); emit(); }, true, 'data'); b.textContent = 'Xoá hết'; }
    else { nc = Date.now(); b.textContent = 'Bấm lần nữa'; setTimeout(() => (b.textContent = 'Xoá hết'), 2500); }
  };

  // nút −/+: bấm hoặc giữ để chạy nhanh
  let hold, holdI;
  const stepBy = (b) => {
    const k = b.closest('.stp').dataset.k, [, , lo, hi, st, u] = STEP.find((s) => s[0] === k);
    const v = Math.min(hi, Math.max(lo, app.cfg[k] + st * +b.dataset.d));
    if (v === app.cfg[k]) return;
    const old = app.cfg[k];
    app.cfg[k] = v;
    // áp dụng ngay cho phiên đang chạy / tạm dừng cùng chế độ
    const S = app.S;
    if (k === S.mode && S.st !== 'idle') {
      const d = (v - old) * MIN;
      if (S.st === 'running') S.end = Math.max(Date.now() + 1000, S.end + d); else S.left = Math.max(1000, S.left + d);
    }
    const o = b.parentNode.querySelector('output'); o.textContent = v + u; restart(o, 'roll');
    if (app.S.st === 'idle' && ['focus', 'short', 'long'].includes(k)) app.S.left = dur(app.S.mode);
    $$('#pres .chip').forEach((c, i) => c.setAttribute('aria-pressed', presetOn(i)));
    save(); emit();
  };
  const stopHold = () => { clearTimeout(hold); clearInterval(holdI); };
  const steps = $('#steps');
  steps.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('button[data-d]');
    if (!b) return;
    e.preventDefault(); stepBy(b); stopHold();
    hold = setTimeout(() => (holdI = setInterval(() => stepBy(b), 90)), 420);
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => steps.addEventListener(ev, stopHold));
  steps.addEventListener('keydown', (e) => { const b = e.target.closest('button[data-d]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); stepBy(b); } });

  // chip & công tắc trong ngăn cài đặt
  $('#drawer').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const { cfg } = app;
    if (b.dataset.pre) guarded('Đã đổi sang ' + PRE[+b.dataset.pre][0], () => { Object.assign(cfg, PRE[+b.dataset.pre][1]); app.S.cyc = 0; renderChips(); setMode('focus', false); });
    else if (b.dataset.bell) { cfg.sound = b.dataset.bell; renderChips(); ring(); save(); }
    else if (b.dataset.amb) {
      cfg.amb = b.dataset.amb;
      if (cfg.amb === 'file' && !A.url) $('#aFile').click();
      else if (cfg.amb === 'none') ambSync(true);
      else preview();
      renderChips(); save(); emit();
    } else if (b.matches('.sw[data-k]')) { cfg[b.dataset.k] = !cfg[b.dataset.k]; b.setAttribute('aria-checked', cfg[b.dataset.k]); save(); emit(); }
  });
  $('#ambs').addEventListener('dblclick', (e) => { if (e.target.closest('[data-amb=file]')) $('#aFile').click(); });
  $('#notifB').onclick = () => {
    const N = window.Notification;
    if (!N) { $('#notifB').textContent = 'Thông báo: không hỗ trợ'; return; }
    if (app.cfg.notif) { app.cfg.notif = false; renderChips(); save(); return; }
    try { N.requestPermission().then((p) => { app.cfg.notif = p === 'granted'; if (!app.cfg.notif) $('#notifB').textContent = 'Thông báo: bị chặn'; renderChips(); save(); }).catch(() => {}); } catch { /* */ }
  };
  $('#aFile').onchange = (e) => { const f = e.target.files[0]; if (!f) return; setFile(f, true); app.cfg.amb = 'file'; renderChips(); save(); preview(); };
  $$('[data-r]').forEach((r) => (r.oninput = () => { const k = r.dataset.r; app.cfg[k] = +r.value; if (k === 'ambVol') setAmbVol(app.cfg.ambVol); save(); }));
  $('[data-r=vol]').onchange = () => ring();

  // sao lưu
  const io = $('#io'), ioS = $('#ioS');
  $('#bExp').onclick = () => {
    const s = JSON.stringify(snapshot(false));
    const show = () => { io.hidden = false; io.value = s; io.select(); ioS.textContent = 'Hãy tự sao chép'; };
    try { navigator.clipboard.writeText(s).then(() => (ioS.textContent = 'Đã sao chép'), show); } catch { show(); }
  };
  $('#bImp').onclick = () => {
    if (io.hidden || !io.value.trim()) { io.hidden = false; io.value = ''; io.focus(); ioS.textContent = 'Dán vào ô dưới rồi bấm lại'; return; }
    try {
      const d = JSON.parse(io.value);
      if (!d || typeof d !== 'object') throw 0;
      load(d); app.S.cyc = 0; renderChips(); setMode('focus', false); io.hidden = true; ioS.textContent = 'Đã nhập';
    } catch { ioS.textContent = 'Dữ liệu không hợp lệ'; }
  };
  $('#bKeys').onclick = () => $('#keys').showModal();
}
