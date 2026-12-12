import { SHELVES } from '../core/config.js';
import { $, $$, escapeHtml, replayClass, setInert } from '../core/dom.js';
import { app, save } from '../core/store.js';
import { formatDuration } from '../core/util.js';
import { toast } from '../ui/feedback.js';
import { ICONS } from '../ui/icons.js';
import { currentTrack, enqueue, isPlaying, musicChanges, playNow, thumbnail } from './player.js';
import { search, shelf, suggest } from './search.js';
import { resyncWithTimer, setSync } from './sync.js';

const SUGGEST_DELAY = 180;
const MENU_WIDTH = 220;
const EQUALIZER = '<span class="meq"><i></i><i></i><i></i></span>';

const music = () => app.music;
const view = { name: 'home', query: '', results: [], recent: [], openListId: null, opener: null };
const shelfResults = {};
let suggestToken = 0;
let pendingItem = null;

const findList = (id) => music().lists.find((list) => list.id === id);
const openList = () => findList(view.openListId);
const isOpen = () => document.body.classList.contains('mus-on');

export function openMusic(on = true) {
  if (on === isOpen()) return;
  const panel = $('#mus');
  document.body.classList.toggle('mus-on', on);
  panel.setAttribute('aria-hidden', String(!on));
  panel.inert = !on;
  setInert('.hero, .band.hide-z', on);
  if (!on) {
    if (view.opener?.isConnected) view.opener.focus({ preventScroll: true });
    return;
  }
  view.opener = document.activeElement;
  renderHome();
  if (matchMedia('(pointer: fine)').matches) setTimeout(() => $('#mq').focus({ preventScroll: true }), 350);
}

export const toggleMusic = () => openMusic(!isOpen());

const lengthBadge = (track) =>
  track.live ? '<em class="live">LIVE</em>' : track.len ? `<em>${formatDuration(track.len)}</em>` : '';

const card = (track, index, source) =>
  `<button class="mc" data-i="${index}" data-src="${source}" style="animation-delay:${Math.min(index, 10) * 35}ms"><span class="mc-img"><img src="${thumbnail(track.id)}" alt="" loading="lazy"><span class="mc-play">${ICONS.playSolid}</span>${lengthBadge(track)}</span><span class="mc-t">${escapeHtml(track.title || 'YouTube')}</span><span class="mc-a">${escapeHtml(track.author || '')}</span></button>`;

const rowNumber = (index, active) =>
  `${active && isPlaying() ? EQUALIZER : `<b>${index + 1}</b>`}<span class="ri-p">${ICONS.playSolid}</span>`;

function row(track, index, source, removable) {
  const active = currentTrack()?.id === track.id;
  const length = track.live ? 'LIVE' : track.len ? formatDuration(track.len) : '';
  const remove = removable
    ? `<button class="ri-b" data-rm="${index}" aria-label="Xoá khỏi danh sách">${ICONS.close}</button>`
    : '';
  return `<li data-i="${index}" data-src="${source}" class="${active ? 'on' : ''}" ${removable ? 'draggable="true"' : ''} style="animation-delay:${Math.min(index, 14) * 25}ms"><span class="ri-n">${rowNumber(index, active)}</span><img src="${thumbnail(track.id, 'default')}" alt="" loading="lazy"><span class="t">${escapeHtml(track.title || 'YouTube')}<small>${escapeHtml(track.author || '')}</small></span><span class="ri-d num">${length}</span><button class="ri-b" data-add="${index}" aria-label="Thêm vào danh sách">${ICONS.add}</button>${remove}</li>`;
}

const skeleton = (count) =>
  '<span class="mc sk"><span class="mc-img"></span><span class="mc-t"></span><span class="mc-a"></span></span>'.repeat(
    count,
  );

function mosaic(list) {
  const ids = list.items.slice(0, 4).map((item) => item.id);
  if (!ids.length) return '<span class="mos empty">♪</span>';
  return `<span class="mos n${ids.length}">${ids.map((id) => `<img src="${thumbnail(id, 'default')}" alt="">`).join('')}</span>`;
}

function renderSyncChips() {
  const state = music();
  const focusChip = (id, name) =>
    `<button class="mchip" data-fl="${escapeHtml(id)}" aria-pressed="${state.focusList === id}">${escapeHtml(name)}</button>`;
  const breakChip = (mode, id, name) =>
    `<button class="mchip" data-bm="${mode}" data-bl="${escapeHtml(id)}" aria-pressed="${state.breakMode === mode && (mode !== 'list' || state.breakList === id)}">${escapeHtml(name)}</button>`;
  $('#syncF').innerHTML =
    focusChip('', 'Bài đang nghe') + state.lists.map((list) => focusChip(list.id, list.name)).join('');
  $('#syncB').innerHTML =
    breakChip('pause', '', 'Tạm dừng') +
    breakChip('play', '', 'Tiếp tục phát') +
    state.lists.map((list) => breakChip('list', list.id, list.name)).join('');
  $('#syncSw').setAttribute('aria-checked', String(Boolean(state.sync)));
  $$('#syncF, #syncB').forEach((element) => element.classList.toggle('off', !state.sync));
}

function renderShelves() {
  const container = $('#shelves');
  if (container.children.length) return;
  container.innerHTML = SHELVES.map(
    (item, index) =>
      `<section class="mrow" data-shelf="${index}" style="--sc:${item.color}"><h3><i></i>${escapeHtml(item.title)}</h3><div class="rail">${skeleton(6)}</div></section>`,
  ).join('');
  const observer = new IntersectionObserver(
    (entries) =>
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        loadShelf(+entry.target.dataset.shelf);
      }),
    { root: $('#mbody'), rootMargin: '200px' },
  );
  $$('#shelves .mrow').forEach((section) => observer.observe(section));
}

function renderHome() {
  const state = music();
  view.name = 'home';
  view.recent = state.recent.slice();
  $('#mres').hidden = true;
  $('#mhome').hidden = false;
  $('#rowRecent').hidden = !view.recent.length;
  $('#recent').innerHTML = view.recent.map((track, index) => card(track, index, 'recent')).join('');
  $('#lists').innerHTML =
    state.lists
      .map(
        (list) =>
          `<button class="lc" data-list="${escapeHtml(list.id)}">${mosaic(list)}<span class="mc-t">${escapeHtml(list.name)}</span><span class="mc-a">${list.items.length} bài</span></button>`,
      )
      .join('') +
    '<button class="lc new" data-newlist="1"><span class="mos empty">+</span><span class="mc-t">Danh sách mới</span></button>';
  renderSyncChips();
  $('#mkey').value = state.key || '';
  renderShelves();
}

async function loadShelf(index) {
  const rail = $(`#shelves [data-shelf="${index}"] .rail`);
  try {
    const results = await shelf(SHELVES[index].query);
    shelfResults[index] = results;
    rail.innerHTML = results.map((track, position) => card(track, position, `shelf${index}`)).join('');
  } catch {
    rail.innerHTML = `<span class="merr">Không tải được <button class="mchip" data-retry="${index}">Thử lại</button></span>`;
  }
}

function showResults(html) {
  $('#mhome').hidden = true;
  $('#mres').hidden = false;
  $('#mres').innerHTML = html;
}

async function runSearch(text) {
  const query = text.trim();
  if (!query) {
    renderHome();
    return;
  }
  view.name = 'search';
  view.query = query;
  suggestToken += 1;
  $('#sug').hidden = true;
  const heading = `<h2>Kết quả cho “${escapeHtml(query)}”</h2>`;
  showResults(`<div class="rh">${heading}</div><ul class="tl">${'<li class="sk"></li>'.repeat(8)}</ul>`);
  try {
    const results = await search(query);
    if (view.query !== query) return;
    view.results = results;
    showResults(
      `<div class="rh"><button class="ib2" data-home="1" aria-label="Quay lại">${ICONS.back}</button>${heading}<button class="mbtn" data-playall="search">${ICONS.playSolid}Phát tất cả</button></div><ul class="tl">${results.map((track, index) => row(track, index, 'search', false)).join('')}</ul>`,
    );
  } catch {
    if (view.query !== query) return;
    showResults(
      `<div class="rh"><h2>Chưa tìm được lúc này</h2></div><p class="mnote">Máy chủ tìm kiếm đang bận. Thử lại sau, hoặc thêm YouTube API key ở cuối trang Nhạc.</p><div class="rbtn"><button class="mbtn" data-again="1">Thử lại</button><a class="mbtn ghost" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(query)}">Tìm trên YouTube</a></div>`,
    );
  }
}

function createList(item) {
  const state = music();
  const list = { id: `l${Date.now()}`, name: `Danh sách ${state.lists.length + 1}`, items: item ? [item] : [] };
  state.lists.push(list);
  save();
  return list;
}

function renderList(id) {
  const list = findList(id);
  if (!list) {
    renderHome();
    return;
  }
  view.name = 'list';
  view.openListId = id;
  const empty = list.items.length ? '' : 'disabled';
  showResults(
    `<div class="lh">${mosaic(list)}<div><small>Danh sách</small><h2 contenteditable="plaintext-only" spellcheck="false" id="lname">${escapeHtml(list.name)}</h2><span class="mc-a">${list.items.length} bài</span></div></div><div class="rbtn"><button class="ib2" data-home="1" aria-label="Quay lại">${ICONS.back}</button><button class="mbtn" data-playall="list" ${empty}>${ICONS.playSolid}Phát</button><button class="mbtn ghost" data-shuffle="1" ${empty}>${ICONS.shuffle}Trộn</button><button class="mbtn ghost danger" data-dellist="1">${ICONS.trash}<span>Xoá danh sách</span></button></div><ul class="tl" id="ltl">${list.items.map((track, index) => row(track, index, 'list', true)).join('')}</ul>${list.items.length ? '' : '<p class="mnote">Tìm bài ở ô phía trên rồi bấm + để thêm.</p>'}`,
  );
  const name = $('#lname');
  name.addEventListener('blur', () => {
    list.name = name.textContent.trim() || list.name;
    name.textContent = list.name;
    save();
  });
  name.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    name.blur();
  });
}

function rerender() {
  if (view.name === 'home') renderHome();
  else if (view.name === 'list') renderList(view.openListId);
}

function showAddMenu(item, anchor) {
  pendingItem = item;
  const menu = $('#addMenu');
  const lists = music().lists.map(
    (list) => `<button data-to="${escapeHtml(list.id)}">${escapeHtml(list.name)}</button>`,
  );
  menu.innerHTML = [
    '<button data-q="next">Phát tiếp theo</button>',
    '<button data-q="end">Thêm vào hàng chờ</button>',
    '<hr>',
    ...lists,
    '<button data-to="new">+ Danh sách mới</button>',
  ].join('');
  menu.hidden = false;
  const rect = anchor.getBoundingClientRect();
  menu.style.left = `${Math.max(8, Math.min(innerWidth - MENU_WIDTH - 8, rect.right - MENU_WIDTH))}px`;
  menu.style.top = `${Math.min(innerHeight - menu.offsetHeight - 8, rect.bottom + 6)}px`;
  replayClass(menu, 'pop');
}

function tracksFor(source) {
  if (source === 'search') return view.results;
  if (source === 'recent') return view.recent;
  if (source === 'list') return openList()?.items || [];
  if (source.startsWith('shelf')) return shelfResults[+source.slice(5)] || [];
  return [];
}

const trackFor = (source, index) => tracksFor(source)[index];

function refreshRows() {
  const id = currentTrack()?.id;
  const playing = isPlaying();
  $$('#mres .tl li[data-i]').forEach((item) => {
    const index = +item.dataset.i;
    const active = trackFor(item.dataset.src, index)?.id === id;
    item.classList.toggle('on', active);
    const number = item.querySelector('.ri-n');
    const mode = active && playing ? 'eq' : 'n';
    if (number.dataset.v === mode) return;
    number.dataset.v = mode;
    number.innerHTML = rowNumber(index, active);
  });
}

function applySyncChoice(update) {
  update(music());
  if (!music().sync) setSync(true);
  else {
    save();
    resyncWithTimer();
  }
  renderHome();
}

function deleteOpenList(button) {
  const state = music();
  if (!button.dataset.sure) {
    button.dataset.sure = '1';
    button.querySelector('span').textContent = 'Bấm lần nữa để xoá';
    return;
  }
  state.lists = state.lists.filter((list) => list.id !== view.openListId);
  if (state.focusList === view.openListId) state.focusList = '';
  if (state.breakList === view.openListId) {
    state.breakList = '';
    if (state.breakMode === 'list') state.breakMode = 'pause';
  }
  save();
  renderHome();
}

const BODY_ACTIONS = [
  [
    'add',
    (target) => {
      const source = target.closest('[data-src]').dataset.src;
      const item = trackFor(source, +target.dataset.add);
      if (item) showAddMenu(item, target);
    },
  ],
  [
    'rm',
    (target) => {
      openList()?.items.splice(+target.dataset.rm, 1);
      save();
      renderList(view.openListId);
    },
  ],
  [
    'home',
    () => {
      $('#mq').value = '';
      renderHome();
    },
  ],
  ['again', () => runSearch(view.query)],
  ['retry', (target) => loadShelf(+target.dataset.retry)],
  ['list', (target) => renderList(target.dataset.list)],
  ['newlist', () => renderList(createList().id)],
  [
    'playall',
    (target) => {
      const source = target.dataset.playall;
      playNow(tracksFor(source), 0, source === 'list' ? view.openListId : '');
    },
  ],
  [
    'shuffle',
    () => {
      const list = openList();
      if (!list?.items.length) return;
      music().shuffle = true;
      playNow(list.items, Math.floor(Math.random() * list.items.length), view.openListId);
    },
  ],
  ['dellist', deleteOpenList],
  [
    'fl',
    (target) =>
      applySyncChoice((state) => {
        state.focusList = target.dataset.fl;
      }),
  ],
  [
    'bm',
    (target) =>
      applySyncChoice((state) => {
        state.breakMode = target.dataset.bm;
        state.breakList = target.dataset.bl || state.breakList;
      }),
  ],
];

function onBodyClick(event) {
  const target = event.target.closest('button, li');
  if (!target) return;
  for (const [key, action] of BODY_ACTIONS) {
    if (target.dataset[key] != null) {
      action(target);
      return;
    }
  }
  if (target.id === 'syncSw') {
    setSync(!music().sync);
    renderHome();
    return;
  }
  const source = target.dataset.src;
  if (source == null || target.dataset.i == null) return;
  playNow(tracksFor(source), +target.dataset.i, source === 'list' ? view.openListId : '');
  if (view.name !== 'home') refreshRows();
}

function onMenuClick(event) {
  const button = event.target.closest('button');
  if (!button || !pendingItem) return;
  const { id, title, author, live } = pendingItem;
  const item = live ? { id, title, author, live } : { id, title, author };
  if (button.dataset.q) {
    const playNext = button.dataset.q === 'next';
    enqueue(item, playNext);
    toast(playNext ? 'Sẽ phát tiếp theo' : 'Đã thêm vào hàng chờ');
  } else if (button.dataset.to === 'new') {
    toast(`Đã tạo ${createList(item).name}`);
  } else {
    const list = findList(button.dataset.to);
    if (!list) return;
    if (list.items.some((track) => track.id === item.id)) toast(`Đã có trong ${list.name}`);
    else {
      list.items.push(item);
      save();
      toast(`Đã thêm vào ${list.name}`);
    }
  }
  $('#addMenu').hidden = true;
  rerender();
}

function bindSearch() {
  const input = $('#mq');
  const suggestions = $('#sug');
  let timer = 0;
  let selected = -1;

  $('#msf').onsubmit = (event) => {
    event.preventDefault();
    clearTimeout(timer);
    runSearch(input.value);
    input.blur();
  };

  input.addEventListener('input', () => {
    clearTimeout(timer);
    selected = -1;
    const value = input.value.trim();
    if (!value) {
      suggestions.hidden = true;
      if (view.name === 'search') renderHome();
      return;
    }
    const token = ++suggestToken;
    timer = setTimeout(async () => {
      const list = await suggest(value);
      const stale = token !== suggestToken || input.value.trim() !== value;
      if (stale || !list.length || document.activeElement !== input) {
        if (token === suggestToken) suggestions.hidden = true;
        return;
      }
      suggestions.innerHTML = list
        .map((text) => `<li><button type="button">${escapeHtml(text)}</button></li>`)
        .join('');
      suggestions.hidden = false;
    }, SUGGEST_DELAY);
  });

  input.addEventListener('keydown', (event) => {
    const buttons = [...suggestions.querySelectorAll('button')];
    if (suggestions.hidden || !buttons.length) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      selected = (selected + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
      buttons.forEach((button, index) => button.classList.toggle('on', index === selected));
      input.value = buttons[selected].textContent;
    } else if (event.key === 'Escape') {
      suggestions.hidden = true;
      event.stopPropagation();
    }
  });

  suggestions.onclick = (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    input.value = button.textContent;
    runSearch(input.value);
  };
}

function bindListReorder() {
  const results = $('#mres');
  let from = null;
  const clearMarks = (...classes) => $$('#ltl li').forEach((item) => item.classList.remove(...classes));
  results.addEventListener('dragstart', (event) => {
    const item = event.target.closest('#ltl li');
    if (!item) return;
    from = +item.dataset.i;
    item.classList.add('drag');
  });
  results.addEventListener('dragover', (event) => {
    if (from == null) return;
    event.preventDefault();
    clearMarks('over');
    event.target.closest('#ltl li')?.classList.add('over');
  });
  results.addEventListener('dragend', () => {
    from = null;
    clearMarks('drag', 'over');
  });
  results.addEventListener('drop', (event) => {
    const item = event.target.closest('#ltl li');
    const list = openList();
    if (!item || from == null || !list) return;
    event.preventDefault();
    list.items.splice(+item.dataset.i, 0, list.items.splice(from, 1)[0]);
    save();
    renderList(view.openListId);
  });
}

function bindDismiss() {
  document.addEventListener('click', (event) => {
    if (!event.target.closest('#msf')) $('#sug').hidden = true;
    if (!event.target.closest('#addMenu, [data-add], #npAdd')) $('#addMenu').hidden = true;
    if (!event.target.closest('#qpop, #npQ')) $('#qpop').hidden = true;
  });
}

export function initLibrary() {
  $('#mus').inert = true;
  $('#musB').onclick = toggleMusic;
  $('#musX').onclick = () => openMusic(false);
  $('#npOpen').onclick = () => openMusic(true);
  $('#mbody').addEventListener('click', onBodyClick);
  $('#addMenu').onclick = onMenuClick;
  $('#npAdd').onclick = (event) => {
    const track = currentTrack();
    if (track) showAddMenu(track, event.currentTarget);
  };
  $('#mkey').addEventListener('change', (event) => {
    music().key = event.target.value.trim();
    save();
    toast(music().key ? 'Đã lưu API key' : 'Đã xoá API key');
  });
  bindSearch();
  bindListReorder();
  bindDismiss();
  musicChanges.subscribe(refreshRows);
}
