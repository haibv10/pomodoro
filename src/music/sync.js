import { $ } from '../core/dom.js';
import { app, isRunning, save } from '../core/store.js';
import * as timer from '../timer/timer.js';
import { toast } from '../ui/feedback.js';
import { currentTrack, isPlaying, pause, playNow, renderBar, resume, setMediaAction, togglePlay } from './player.js';

const music = () => app.music;

let lastKey = '';
let drivenByMusic = false;

export function syncWithTimer(mode, running, force) {
  const state = music();
  if (!state.sync) {
    lastKey = '';
    return;
  }
  const key = [mode, running, state.breakMode, state.focusList, state.breakList].join('|');
  if (key === lastKey && !force) return;
  lastKey = key;
  if (drivenByMusic) return;
  const focus = mode === 'focus';
  const breakList = !focus && state.breakMode === 'list';
  if (!running || (!focus && state.breakMode === 'pause')) {
    pause();
    return;
  }
  const listId = focus ? state.focusList : breakList ? state.breakList : '';
  const list = state.lists.find((item) => item.id === listId);
  if (list?.items.length) {
    if (state.src !== listId) {
      const start = state.shuffle ? Math.floor(Math.random() * list.items.length) : 0;
      playNow(list.items, start, listId);
      return;
    }
  } else if (breakList) {
    pause();
    return;
  }
  if (!isPlaying()) resume();
}

export function resyncWithTimer() {
  syncWithTimer(app.timer.mode, isRunning(), true);
}

function driveTimer(action) {
  drivenByMusic = true;
  try {
    action();
  } finally {
    drivenByMusic = false;
  }
}

export function toggleFromMusic() {
  const state = music();
  if (!currentTrack()) return;
  if (isPlaying()) {
    pause();
    if (state.sync && isRunning()) driveTimer(timer.pause);
    return;
  }
  togglePlay();
  const canRun = app.timer.mode === 'focus' || state.breakMode !== 'pause';
  if (state.sync && !isRunning() && canRun) driveTimer(timer.start);
}

export function setSync(on) {
  music().sync = on;
  save();
  renderBar();
  toast(on ? 'Nhạc đồng bộ với đồng hồ' : 'Nhạc chạy độc lập');
  if (on) resyncWithTimer();
}

export function initMusicSync() {
  $('#npPlay').onclick = toggleFromMusic;
  $('#npSync').onclick = () => setSync(!music().sync);
  setMediaAction('play', () => {
    if (!isPlaying()) toggleFromMusic();
  });
  setMediaAction('pause', () => {
    if (isPlaying()) toggleFromMusic();
  });
}
