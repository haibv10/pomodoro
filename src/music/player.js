import { $, escapeHtml } from '../core/dom.js';
import { createSignal } from '../core/signal.js';
import { app, save } from '../core/store.js';
import { formatDuration } from '../core/util.js';
import { toast } from '../ui/feedback.js';
import { ICONS } from '../ui/icons.js';
import { isVideoId } from './search.js';

const STATE = { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 };
const RECENT_LIMIT = 20;
const RESTART_THRESHOLD = 3;
const ERROR_SKIP_DELAY = 1200;
const PLAYER_VARS = { playsinline: 1, rel: 0, modestbranding: 1, iv_load_policy: 3, controls: 0, disablekb: 1, fs: 0 };
const REPEAT_NEXT = { off: 'all', all: 'one', one: 'off' };
const REPEAT_LABEL = { off: 'Lặp: tắt', all: 'Lặp cả danh sách', one: 'Lặp 1 bài' };

const music = () => app.music;
const player = {
  yt: null,
  ready: false,
  api: 'idle',
  pending: null,
  state: STATE.UNSTARTED,
  seeking: false,
  wanted: false,
  closed: false,
  failures: 0,
  live: false,
};
const el = {};

export const musicChanges = createSignal();

export const thumbnail = (id, quality = 'mqdefault') =>
  `https://i.ytimg.com/vi/${isVideoId(id) ? id : ''}/${quality}.jpg`;

export const currentTrack = () => music().queue[music().idx] || null;

export const isPlaying = () => player.wanted && (player.state === STATE.PLAYING || player.state === STATE.BUFFERING);

function toTrack(item) {
  const track = { id: item.id, title: item.title || '', author: item.author || '' };
  if (item.live) track.live = true;
  return track;
}

const needsReload = () => !player.ready || [STATE.ENDED, STATE.UNSTARTED, STATE.CUED].includes(player.state);

function setState(state) {
  player.state = state;
  renderBar();
  musicChanges.emit();
}

function loadApi() {
  if (player.api !== 'idle') return;
  player.api = 'loading';
  window.onYouTubeIframeAPIReady = () => {
    player.api = 'ready';
    const playerVars = { ...PLAYER_VARS };
    if (location.origin && location.origin !== 'null') playerVars.origin = location.origin;
    player.yt = new window.YT.Player('ytp', {
      width: '100%',
      height: '100%',
      playerVars,
      events: {
        onReady: () => {
          player.ready = true;
          player.yt.setVolume(music().vol);
          const pending = player.pending;
          player.pending = null;
          pending?.();
        },
        onStateChange: (event) => onStateChange(event.data),
        onError: onPlayerError,
      },
    });
  };
  const script = document.createElement('script');
  script.src = 'https://www.youtube.com/iframe_api';
  script.onerror = markBlocked;
  document.head.appendChild(script);
}

function markBlocked() {
  player.api = 'blocked';
  if (player.state === STATE.BUFFERING) setState(STATE.UNSTARTED);
  el.blocked.hidden = false;
  const track = currentTrack();
  el.openOnYouTube.href = track ? `https://www.youtube.com/watch?v=${track.id}` : 'https://www.youtube.com';
}

function withPlayer(action) {
  if (player.ready) {
    action();
    return;
  }
  player.pending = action;
  loadApi();
}

function onStateChange(state) {
  player.state = state;
  const active = state === STATE.PLAYING || state === STATE.BUFFERING;
  if (active && !player.wanted) {
    if (player.closed) player.yt.stopVideo();
    else player.yt.pauseVideo();
    if (state === STATE.PLAYING) return;
  }
  if (state === STATE.ENDED && player.wanted) next(true);
  if (state === STATE.PLAYING) {
    player.failures = 0;
    fillTrackInfo();
    detectLive();
  }
  renderBar();
  musicChanges.emit();
}

function detectLive() {
  const track = currentTrack();
  if (!track || track.live || !player.yt.getVideoData?.()?.isLive) return;
  track.live = true;
  player.live = true;
  save();
}

function fillTrackInfo() {
  const track = currentTrack();
  const data = player.yt.getVideoData?.();
  if (!track || !data?.title || track.title) return;
  track.title = data.title;
  track.author = data.author || '';
  save();
}

function onPlayerError() {
  player.failures += 1;
  if (player.failures >= music().queue.length) {
    player.failures = 0;
    toast('Không phát được bài nào trong hàng chờ');
    pause();
    return;
  }
  toast('Bài này không phát được, chuyển bài');
  setTimeout(() => next(true, true), ERROR_SKIP_DELAY);
}

export function playIndex(index) {
  const state = music();
  if (index < 0 || index >= state.queue.length) return;
  state.idx = index;
  player.wanted = true;
  player.closed = false;
  const track = currentTrack();
  player.live = Boolean(track.live);
  state.recent = [track, ...state.recent.filter((item) => item.id !== track.id)].slice(0, RECENT_LIMIT);
  showBar();
  if (player.api === 'blocked') markBlocked();
  withPlayer(() => player.yt.loadVideoById(track.id));
  player.state = STATE.BUFFERING;
  save();
  renderBar();
  updateMediaSession();
  musicChanges.emit();
}

export function playNow(items, start = 0, source = '') {
  if (!items.length) return;
  music().queue = items.map(toTrack);
  music().src = source;
  playIndex(start);
}

export function enqueue(item, playNext) {
  const state = music();
  if (!state.queue.length || state.idx < 0) {
    playNow([item]);
    return;
  }
  state.queue.splice(playNext ? state.idx + 1 : state.queue.length, 0, toTrack(item));
  save();
  musicChanges.emit();
}

export function next(auto = false, skipping = false) {
  const state = music();
  const count = state.queue.length;
  if (!count) return;
  if (auto && !skipping && state.repeat === 'one') {
    player.wanted = true;
    withPlayer(() => {
      player.yt.seekTo(0, true);
      player.yt.playVideo();
    });
    return;
  }
  let index =
    state.shuffle && count > 1 ? (state.idx + 1 + Math.floor(Math.random() * (count - 1))) % count : state.idx + 1;
  if (index >= count) {
    if (auto && state.repeat !== 'all') {
      setState(STATE.ENDED);
      return;
    }
    index = 0;
  }
  playIndex(index);
}

export function previous() {
  const state = music();
  if (player.ready && player.yt.getCurrentTime() > RESTART_THRESHOLD) {
    player.yt.seekTo(0, true);
    return;
  }
  playIndex(state.idx > 0 ? state.idx - 1 : state.queue.length - 1);
}

export function pause() {
  player.wanted = false;
  if (player.ready) {
    player.yt.pauseVideo();
    return;
  }
  player.pending = null;
  if (player.state === STATE.BUFFERING) setState(STATE.UNSTARTED);
}

export function resume() {
  if (!currentTrack()) return;
  if (needsReload()) {
    playIndex(music().idx);
    return;
  }
  player.wanted = true;
  player.yt.playVideo();
}

export function togglePlay() {
  if (!currentTrack()) return;
  if (isPlaying()) pause();
  else resume();
}

export function setVolume(volume) {
  music().vol = volume;
  if (player.ready) {
    player.yt.setVolume(volume);
    if (volume > 0) player.yt.unMute();
  }
  save();
}

export function removeAt(index) {
  const state = music();
  state.queue.splice(index, 1);
  if (index < state.idx) state.idx -= 1;
  else if (index === state.idx) {
    if (state.queue.length) playIndex(Math.min(index, state.queue.length - 1));
    else stop();
  }
  save();
  musicChanges.emit();
}

export function stop() {
  player.wanted = false;
  player.closed = true;
  player.pending = null;
  if (player.ready) player.yt.stopVideo();
  player.state = STATE.UNSTARTED;
  music().idx = -1;
  save();
  el.bar.hidden = true;
  el.video.hidden = true;
  el.video.classList.remove('big');
  document.body.classList.remove('np-on');
  musicChanges.emit();
}

function showBar() {
  if (!el.bar.hidden) return;
  el.bar.hidden = false;
  el.video.hidden = false;
  document.body.classList.add('np-on');
}

export function renderBar() {
  const track = currentTrack();
  const state = music();
  if (!track) return;
  const playing = isPlaying();
  el.title.textContent = track.title || 'YouTube';
  el.title.title = track.title || '';
  el.author.textContent = track.author || '';
  el.video.style.backgroundImage = `url("${thumbnail(track.id)}")`;
  if (el.play.dataset.p !== String(playing)) {
    el.play.dataset.p = String(playing);
    el.play.innerHTML = playing ? ICONS.pauseSolid : ICONS.playSolid;
    el.play.setAttribute('aria-label', playing ? 'Tạm dừng nhạc' : 'Phát nhạc');
  }
  el.play.classList.toggle('buf', player.state === STATE.BUFFERING);
  el.shuffle.setAttribute('aria-pressed', String(state.shuffle));
  el.repeat.setAttribute('aria-pressed', String(state.repeat !== 'off'));
  el.repeat.dataset.one = String(state.repeat === 'one');
  el.sync.setAttribute('aria-pressed', String(Boolean(state.sync)));
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
}

export function tickMusic() {
  if (!player.ready || el.bar.hidden || player.seeking) return;
  const current = player.yt.getCurrentTime?.() || 0;
  const total = player.yt.getDuration?.() || 0;
  const { live } = player;
  const progress = total ? current / total : 0;
  el.current.textContent = live ? '' : formatDuration(current);
  el.duration.textContent = live ? 'LIVE' : formatDuration(total);
  el.seek.disabled = live;
  el.seek.value = String(Math.round(progress * 1000));
  el.seek.style.setProperty('--f', `${progress * 100}%`);
  el.line.style.width = `${progress * 100}%`;
}

function updateMediaSession() {
  const track = currentTrack();
  if (!track || !('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title || 'YouTube',
      artist: track.author || '',
      artwork: [
        { src: thumbnail(track.id), sizes: '320x180', type: 'image/jpeg' },
        { src: thumbnail(track.id, 'hqdefault'), sizes: '480x360', type: 'image/jpeg' },
      ],
    });
  } catch {}
}

export function setMediaAction(action, handler) {
  try {
    navigator.mediaSession?.setActionHandler(action, handler);
  } catch {}
}

export function renderQueue() {
  const state = music();
  el.queueList.innerHTML = state.queue
    .map(
      (track, index) =>
        `<li data-i="${index}" class="${index === state.idx ? 'on' : ''}"><img src="${thumbnail(track.id, 'default')}" alt="" loading="lazy"><span class="t">${escapeHtml(track.title || 'YouTube')}<small>${escapeHtml(track.author || '')}</small></span><button class="del" aria-label="Bỏ khỏi hàng chờ">${ICONS.close}</button></li>`,
    )
    .join('');
  el.queueList.querySelector('li.on')?.scrollIntoView({ block: 'nearest' });
}

function cacheElements() {
  Object.assign(el, {
    bar: $('#np'),
    video: $('#vbox'),
    title: $('#npT'),
    author: $('#npA'),
    play: $('#npPlay'),
    shuffle: $('#npShuf'),
    repeat: $('#npRep'),
    sync: $('#npSync'),
    current: $('#npCur'),
    duration: $('#npDur'),
    seek: $('#npSeek'),
    volume: $('#npVol'),
    line: $('#npLine'),
    blocked: $('#vblock'),
    openOnYouTube: $('#vOpen'),
    queuePanel: $('#qpop'),
    queueList: $('#qlist'),
  });
}

function bindTransport() {
  $('#npNext').onclick = () => next();
  $('#npPrev').onclick = previous;
  $('#npX').onclick = stop;
  el.shuffle.onclick = () => {
    music().shuffle = !music().shuffle;
    save();
    renderBar();
    toast(music().shuffle ? 'Trộn bài: bật' : 'Trộn bài: tắt');
  };
  el.repeat.onclick = () => {
    music().repeat = REPEAT_NEXT[music().repeat] || 'off';
    save();
    renderBar();
    toast(REPEAT_LABEL[music().repeat]);
  };
  setMediaAction('nexttrack', () => next());
  setMediaAction('previoustrack', previous);
}

function bindSeek() {
  el.seek.addEventListener('input', () => {
    player.seeking = true;
    el.seek.style.setProperty('--f', `${el.seek.value / 10}%`);
    if (player.ready) el.current.textContent = formatDuration((el.seek.value / 1000) * player.yt.getDuration());
  });
  el.seek.addEventListener('change', () => {
    if (player.ready) player.yt.seekTo((el.seek.value / 1000) * player.yt.getDuration(), true);
    player.seeking = false;
  });
}

function bindVolume() {
  const applyVolume = () => {
    setVolume(+el.volume.value);
    el.volume.style.setProperty('--f', `${el.volume.value}%`);
  };
  el.volume.value = String(music().vol);
  el.volume.style.setProperty('--f', `${music().vol}%`);
  el.volume.oninput = applyVolume;
  $('#npMute').onclick = () => {
    const state = music();
    if (state.vol) state.lastVol = state.vol;
    el.volume.value = String(state.vol ? 0 : state.lastVol || 70);
    applyVolume();
  };
}

function bindQueue() {
  $('#npQ').onclick = () => {
    el.queuePanel.hidden = !el.queuePanel.hidden;
    if (!el.queuePanel.hidden) renderQueue();
  };
  el.queueList.onclick = (event) => {
    const item = event.target.closest('li');
    if (!item) return;
    const index = +item.dataset.i;
    if (event.target.closest('.del')) removeAt(index);
    else playIndex(index);
    renderQueue();
  };
  musicChanges.subscribe(() => {
    if (!el.queuePanel.hidden) renderQueue();
  });
}

export function initPlayer() {
  cacheElements();
  bindTransport();
  bindSeek();
  bindVolume();
  bindQueue();
  document.addEventListener('securitypolicyviolation', (event) => {
    if (/youtube/i.test(event.blockedURI || '')) markBlocked();
  });
  document.querySelectorAll('#np .nb').forEach((button) => {
    button.title = button.getAttribute('aria-label');
  });
  if (currentTrack()) {
    showBar();
    renderBar();
    el.current.textContent = '0:00';
  }
}
