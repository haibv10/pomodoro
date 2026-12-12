// Màn hình Nhạc: tìm kiếm, kệ playlist kiểu Netflix, danh sách riêng, nhạc theo phiên
import { app, $, $$, esc, save, restart } from './store.js';
import { search, suggest, shelf } from './search.js';
import { thumb, cur, playNow, enqueue, onMusic, playing, fmtS, setSync, onTimer } from './music.js';
import { toast } from './fx.js';

const M = () => app.music;
const SHELVES = [
  ['Lo-fi học bài', 'lofi hip hop study beats', '#7b5cff'],
  ['Piano nhẹ nhàng', 'relaxing piano music for studying', '#2a9d8f'],
  ['Jazz quán cà phê', 'coffee shop jazz music', '#c47a2c'],
  ['Không lời tập trung', 'deep focus instrumental music', '#3a6ff7'],
  ['Nhạc Việt chill', 'nhạc chill việt nhẹ nhàng', '#e04f6a'],
  ['Mưa & thiên nhiên', 'rain sounds for studying', '#3f8f6b'],
  ['K-drama OST', 'kdrama ost playlist', '#d65db1'],
  ['Synthwave', 'synthwave mix', '#ff6b35'],
];
const I = {
  play: '<svg class="i" viewBox="0 0 24 24"><path d="m7 4 13 8-13 8z" fill="currentColor"/></svg>',
  add: '<svg class="i" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  x: '<svg class="i" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  back: '<svg class="i" viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>',
  shuf: '<svg class="i" viewBox="0 0 24 24"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>',
  trash: '<svg class="i" viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>',
};
const eq = '<span class="meq"><i></i><i></i><i></i></span>';
let results = [], resQ = '', view = 'home', openList = null, sugTok = 0, recentSnap = [], opener = null;

// ---------- mở / đóng ----------
export function openMusic(on = true) {
  const p = $('#mus');
  if (on === document.body.classList.contains('mus-on')) return;
  document.body.classList.toggle('mus-on', on);
  p.setAttribute('aria-hidden', !on); p.inert = !on;
  // giữ Tab trong màn hình Nhạc (thanh Đang phát vẫn dùng được)
  document.querySelectorAll('.hero, main, .band.hide-z').forEach((el) => (el.inert = on));
  // chỉ tự đặt con trỏ vào ô tìm kiếm trên máy có chuột (điện thoại sẽ bật bàn phím che màn hình)
  if (on) { opener = document.activeElement; renderHome(); if (matchMedia('(pointer: fine)').matches) setTimeout(() => $('#mq').focus({ preventScroll: true }), 350); }
  else if (opener && opener.isConnected) opener.focus({ preventScroll: true });
}

// ---------- thẻ bài ----------
const card = (t, i, src) => `<button class="mc" data-i="${i}" data-src="${src}" style="animation-delay:${Math.min(i, 10) * 35}ms">
  <span class="mc-img"><img src="${thumb(t.id)}" alt="" loading="lazy"><span class="mc-play">${I.play}</span>${t.live ? '<em class="live">LIVE</em>' : t.len ? `<em>${fmtS(t.len)}</em>` : ''}</span>
  <span class="mc-t">${esc(t.title || 'YouTube')}</span><span class="mc-a">${esc(t.author || '')}</span></button>`;
const rowItem = (t, i, src, canDel) => `<li data-i="${i}" data-src="${src}" class="${cur()?.id === t.id ? 'on' : ''}" ${canDel ? 'draggable="true"' : ''} style="animation-delay:${Math.min(i, 14) * 25}ms">
  <span class="ri-n">${cur()?.id === t.id && playing() ? eq : `<b>${i + 1}</b>`}<span class="ri-p">${I.play}</span></span>
  <img src="${thumb(t.id, 'default')}" alt="" loading="lazy"><span class="t">${esc(t.title || 'YouTube')}<small>${esc(t.author || '')}</small></span>
  <span class="ri-d num">${t.live ? 'LIVE' : t.len ? fmtS(t.len) : ''}</span>
  <button class="ri-b" data-add="${i}" aria-label="Thêm vào danh sách">${I.add}</button>${canDel ? `<button class="ri-b" data-rm="${i}" aria-label="Xoá khỏi danh sách">${I.x}</button>` : ''}</li>`;
const skel = (n) => Array.from({ length: n }, () => '<span class="mc sk"><span class="mc-img"></span><span class="mc-t"></span><span class="mc-a"></span></span>').join('');
const mosaic = (L) => { const ids = L.items.slice(0, 4).map((x) => x.id); return ids.length ? `<span class="mos n${Math.min(ids.length, 4)}">${ids.map((id) => `<img src="${thumb(id, 'default')}" alt="">`).join('')}</span>` : '<span class="mos empty">♪</span>'; };

// ---------- trang chính ----------
const shelfData = {};
function renderHome() {
  view = 'home';
  $('#mres').hidden = true; $('#mhome').hidden = false;
  const m = M();
  $('#rowRecent').hidden = !m.recent.length;
  recentSnap = m.recent.slice();
  $('#recent').innerHTML = recentSnap.map((t, i) => card(t, i, 'recent')).join('');
  $('#lists').innerHTML = m.lists.map((L) => `<button class="lc" data-list="${L.id}">${mosaic(L)}<span class="mc-t">${esc(L.name)}</span><span class="mc-a">${L.items.length} bài</span></button>`).join('') +
    '<button class="lc new" data-newlist="1"><span class="mos empty">+</span><span class="mc-t">Danh sách mới</span></button>';
  const fc = (id, name) => `<button class="mchip" data-fl="${id}" aria-pressed="${m.focusList === id}">${esc(name)}</button>`;
  const bc = (mode, id, name) => `<button class="mchip" data-bm="${mode}" data-bl="${id}" aria-pressed="${m.breakMode === mode && (mode !== 'list' || m.breakList === id)}">${esc(name)}</button>`;
  $('#syncF').innerHTML = fc('', 'Bài đang nghe') + m.lists.map((L) => fc(L.id, L.name)).join('');
  $('#syncB').innerHTML = bc('pause', '', 'Tạm dừng') + bc('play', '', 'Tiếp tục phát') + m.lists.map((L) => bc('list', L.id, L.name)).join('');
  $('#syncSw').setAttribute('aria-checked', !!m.sync);
  $$('#syncF, #syncB').forEach((el) => el.classList.toggle('off', !m.sync));
  $('#mkey').value = m.key || '';
  const sh = $('#shelves');
  if (!sh.children.length) {
    sh.innerHTML = SHELVES.map(([n, , c], i) => `<section class="mrow" data-shelf="${i}" style="--sc:${c}"><h3><i></i>${n}</h3><div class="rail">${skel(6)}</div></section>`).join('');
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); loadShelf(+e.target.dataset.shelf); } }), { root: $('#mbody'), rootMargin: '200px' });
    $$('#shelves .mrow').forEach((r) => io.observe(r));
  }
}
async function loadShelf(i) {
  const rail = $(`#shelves [data-shelf="${i}"] .rail`);
  try {
    const r = await shelf(SHELVES[i][1]);
    shelfData[i] = r;
    rail.innerHTML = r.map((t, k) => card(t, k, 'shelf' + i)).join('');
  } catch {
    rail.innerHTML = `<span class="merr">Không tải được <button class="mchip" data-retry="${i}">Thử lại</button></span>`;
  }
}

// ---------- kết quả tìm kiếm ----------
async function doSearch(q) {
  q = q.trim();
  if (!q) return renderHome();
  view = 'search'; resQ = q;
  sugTok++; $('#sug').hidden = true;
  $('#mhome').hidden = true; $('#mres').hidden = false;
  $('#mres').innerHTML = `<div class="rh"><h2>Kết quả cho “${esc(q)}”</h2></div><ul class="tl">${'<li class="sk"></li>'.repeat(8)}</ul>`;
  try {
    results = await search(q);
    if (resQ !== q) return;
    renderResults();
  } catch {
    if (resQ !== q) return;
    $('#mres').innerHTML = `<div class="rh"><h2>Chưa tìm được lúc này</h2></div><p class="mnote">Máy chủ tìm kiếm đang bận. Thử lại sau, hoặc thêm YouTube API key ở cuối trang Nhạc.</p>
      <div class="rbtn"><button class="mbtn" data-again="1">Thử lại</button><a class="mbtn ghost" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(q)}">Tìm trên YouTube</a></div>`;
  }
}
function renderResults() {
  $('#mres').innerHTML = `<div class="rh"><button class="ib2" data-home="1" aria-label="Quay lại">${I.back}</button><h2>Kết quả cho “${esc(resQ)}”</h2>
    <button class="mbtn" data-playall="search">${I.play}Phát tất cả</button></div><ul class="tl">${results.map((t, i) => rowItem(t, i, 'search', false)).join('')}</ul>`;
}

// ---------- danh sách riêng ----------
function newList(item) {
  const m = M(), L = { id: 'l' + Date.now(), name: 'Danh sách ' + (m.lists.length + 1), items: item ? [item] : [] };
  m.lists.push(L); save();
  return L;
}
function renderList(id) {
  const L = M().lists.find((l) => l.id === id);
  if (!L) return renderHome();
  view = 'list'; openList = id;
  $('#mhome').hidden = true; $('#mres').hidden = false;
  $('#mres').innerHTML = `<div class="lh">${mosaic(L)}<div><small>Danh sách</small><h2 contenteditable="plaintext-only" spellcheck="false" id="lname">${esc(L.name)}</h2><span class="mc-a">${L.items.length} bài</span></div></div>
    <div class="rbtn"><button class="ib2" data-home="1" aria-label="Quay lại">${I.back}</button>
    <button class="mbtn" data-playall="list" ${L.items.length ? '' : 'disabled'}>${I.play}Phát</button>
    <button class="mbtn ghost" data-shuffle="1" ${L.items.length ? '' : 'disabled'}>${I.shuf}Trộn</button>
    <button class="mbtn ghost danger" data-dellist="1">${I.trash}<span>Xoá danh sách</span></button></div>
    <ul class="tl" id="ltl">${L.items.map((t, i) => rowItem(t, i, 'list', true)).join('')}</ul>${L.items.length ? '' : '<p class="mnote">Tìm bài ở ô phía trên rồi bấm + để thêm.</p>'}`;
  const nm = $('#lname');
  nm.addEventListener('blur', () => { L.name = nm.textContent.trim() || L.name; nm.textContent = L.name; save(); });
  nm.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); nm.blur(); } });
}

// ---------- menu "thêm vào danh sách" ----------
let pendingItem = null;
function addMenu(item, btn) {
  pendingItem = item;
  const menu = $('#addMenu'), m = M();
  menu.innerHTML = `<button data-q="next">Phát tiếp theo</button><button data-q="end">Thêm vào hàng chờ</button><hr>` +
    m.lists.map((L) => `<button data-to="${L.id}">${esc(L.name)}</button>`).join('') + '<button data-to="new">+ Danh sách mới</button>';
  menu.hidden = false;
  const r = btn.getBoundingClientRect(), w = 220;
  menu.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px';
  menu.style.top = Math.min(innerHeight - menu.offsetHeight - 8, r.bottom + 6) + 'px';
  restart(menu, 'pop');
}
function itemFor(src, i) {
  if (src === 'search') return results[i];
  if (src === 'recent') return recentSnap[i];
  if (src === 'list') return M().lists.find((l) => l.id === openList)?.items[i];
  if (src === 'queue') return M().queue[i];
  if (src.startsWith('shelf')) return shelfData[+src.slice(5)]?.[i];
}
function listFor(src) {
  if (src === 'search') return results;
  if (src === 'recent') return recentSnap;
  if (src === 'list') return M().lists.find((l) => l.id === openList)?.items || [];
  if (src.startsWith('shelf')) return shelfData[+src.slice(5)] || [];
  return [];
}

// ---------- gắn sự kiện ----------
export function initMusicUI() {
  $('#mus').inert = true;
  $('#musB').onclick = () => openMusic(!document.body.classList.contains('mus-on'));
  $('#musX').onclick = () => openMusic(false);
  $('#npOpen').onclick = () => openMusic(true);

  // tìm kiếm + gợi ý
  const q = $('#mq'), sug = $('#sug');
  let st, si = -1;
  $('#msf').onsubmit = (e) => { e.preventDefault(); clearTimeout(st); doSearch(q.value); q.blur(); };
  q.addEventListener('input', () => {
    clearTimeout(st); si = -1;
    const v = q.value.trim();
    if (!v) { sug.hidden = true; if (view === 'search') renderHome(); return; }
    const tok = ++sugTok;
    st = setTimeout(async () => {
      const s = await suggest(v);
      if (tok !== sugTok || q.value.trim() !== v || !s.length || document.activeElement !== q) { if (tok === sugTok) sug.hidden = true; return; }
      sug.innerHTML = s.map((x) => `<li><button type="button">${esc(x)}</button></li>`).join('');
      sug.hidden = false;
    }, 180);
  });
  q.addEventListener('keydown', (e) => {
    const items = [...sug.querySelectorAll('button')];
    if (sug.hidden || !items.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      si = (si + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items.forEach((b, i) => b.classList.toggle('on', i === si));
      q.value = items[si].textContent;
    } else if (e.key === 'Escape') { sug.hidden = true; e.stopPropagation(); }
  });
  sug.onclick = (e) => { const b = e.target.closest('button'); if (b) { q.value = b.textContent; doSearch(q.value); } };
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#msf')) sug.hidden = true;
    if (!e.target.closest('#addMenu, [data-add], #npAdd')) $('#addMenu').hidden = true;
    if (!e.target.closest('#qpop, #npQ')) $('#qpop').hidden = true;
  });

  // bấm trong màn hình nhạc
  $('#mbody').addEventListener('click', (e) => {
    const t = e.target.closest('button, li');
    if (!t) return;
    const m = M();
    if (t.dataset.add != null) { const li = t.closest('[data-src]'), it = itemFor(li.dataset.src, +t.dataset.add); if (it) addMenu(it, t); return; }
    if (t.dataset.rm != null) { const L = m.lists.find((l) => l.id === openList); L.items.splice(+t.dataset.rm, 1); save(); renderList(openList); return; }
    if (t.dataset.home) { $('#mq').value = ''; return renderHome(); }
    if (t.dataset.again) return doSearch(resQ);
    if (t.dataset.retry != null) { loadShelf(+t.dataset.retry); return; }
    if (t.dataset.list) return renderList(t.dataset.list);
    if (t.dataset.newlist) { const L = newList(); renderList(L.id); return; }
    if (t.dataset.playall) { const l = listFor(t.dataset.playall); playNow(l, 0, t.dataset.playall === 'list' ? openList : ''); return; }
    if (t.dataset.shuffle) { const L = m.lists.find((l) => l.id === openList); m.shuffle = true; playNow(L.items, Math.floor(Math.random() * L.items.length), openList); return; }
    if (t.dataset.dellist) {
      if (t.dataset.sure) { m.lists = m.lists.filter((l) => l.id !== openList); if (m.focusList === openList) m.focusList = ''; if (m.breakList === openList) { m.breakList = ''; if (m.breakMode === 'list') m.breakMode = 'pause'; } save(); return renderHome(); }
      t.dataset.sure = 1; t.querySelector('span').textContent = 'Bấm lần nữa để xoá'; return;
    }
    if (t.dataset.fl != null) { m.focusList = t.dataset.fl; if (!m.sync) setSync(true); else { save(); onTimer(app.S.mode, app.S.st === 'running', true); } renderHome(); return; }
    if (t.dataset.bm) { m.breakMode = t.dataset.bm; m.breakList = t.dataset.bl || m.breakList; if (!m.sync) setSync(true); else { save(); onTimer(app.S.mode, app.S.st === 'running', true); } renderHome(); return; }
    if (t.id === 'syncSw') { setSync(!m.sync); renderHome(); return; }
    const src = t.dataset.src;
    if (src != null && t.dataset.i != null) {
      const list = listFor(src);
      playNow(list, +t.dataset.i, src === 'list' ? openList : '');
      if (view !== 'home') refreshRows();
    }
  });
  $('#mkey').addEventListener('change', (e) => { M().key = e.target.value.trim(); save(); toast(M().key ? 'Đã lưu API key' : 'Đã xoá API key'); });

  // menu thêm
  $('#addMenu').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b || !pendingItem) return;
    const m = M(), it = { id: pendingItem.id, title: pendingItem.title, author: pendingItem.author };
    if (b.dataset.q) { enqueue(it, b.dataset.q === 'next'); toast(b.dataset.q === 'next' ? 'Sẽ phát tiếp theo' : 'Đã thêm vào hàng chờ'); }
    else if (b.dataset.to === 'new') { const L = newList(it); toast('Đã tạo ' + L.name); }
    else { const L = m.lists.find((l) => l.id === b.dataset.to); if (L.items.some((x) => x.id === it.id)) toast('Đã có trong ' + L.name); else { L.items.push(it); save(); toast('Đã thêm vào ' + L.name); } }
    $('#addMenu').hidden = true;
    if (view === 'home') renderHome(); else if (view === 'list') renderList(openList);
  };
  $('#npAdd').onclick = (e) => { const t = cur(); if (t) addMenu(t, e.currentTarget); };

  // kéo thả sắp xếp bài trong danh sách
  let from = null;
  const mres = $('#mres');
  mres.addEventListener('dragstart', (e) => { const li = e.target.closest('#ltl li'); if (!li) return; from = +li.dataset.i; li.classList.add('drag'); });
  mres.addEventListener('dragover', (e) => { if (from == null) return; e.preventDefault(); $$('#ltl li.over').forEach((x) => x.classList.remove('over')); e.target.closest('#ltl li')?.classList.add('over'); });
  mres.addEventListener('dragend', () => { from = null; $$('#ltl li').forEach((x) => x.classList.remove('drag', 'over')); });
  mres.addEventListener('drop', (e) => {
    const li = e.target.closest('#ltl li');
    if (!li || from == null) return;
    e.preventDefault();
    const L = M().lists.find((l) => l.id === openList), to = +li.dataset.i;
    L.items.splice(to, 0, L.items.splice(from, 1)[0]); save(); renderList(openList);
  });

  onMusic(refreshRows);
}
// đánh dấu bài đang phát trong danh sách đang mở
function refreshRows() {
  const id = cur()?.id, p = playing();
  $$('#mres .tl li[data-i]').forEach((li) => {
    const src = li.dataset.src, t = itemFor(src, +li.dataset.i), on = t && t.id === id;
    li.classList.toggle('on', !!on);
    const n = li.querySelector('.ri-n');
    const want = on && p ? 'eq' : 'n';
    if (n.dataset.v !== want) { n.dataset.v = want; n.innerHTML = (want === 'eq' ? eq : `<b>${+li.dataset.i + 1}</b>`) + `<span class="ri-p">${I.play}</span>`; }
  });
}
