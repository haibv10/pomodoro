import { MODE_COLOR, MODE_NAME } from '../core/config.js';
import { $, $$, replayClass } from '../core/dom.js';
import { activeTask, app, duration, isRunning, remaining } from '../core/store.js';
import { clamp, formatCountdown } from '../core/util.js';
import { syncAmbient } from '../audio/ambient.js';
import { tickMusic } from '../music/player.js';
import { syncWithTimer } from '../music/sync.js';
import { isBlinking, stopBlink } from '../timer/attention.js';
import { finish, setMode, toggle } from '../timer/timer.js';
import { keepAwake } from '../timer/wake-lock.js';
import { bubbles, favicon, resetDigits, setDigits } from './effects.js';
import { ICONS } from './icons.js';
import { renderNotes } from './notes.js';
import { updatePip } from './pip.js';
import { renderStats } from './stats.js';
import { renderTasks } from './tasks.js';
import { withUndo } from './undo.js';

const RADIUS = 92;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const BREATH_CYCLE = 10000;
const FINAL_SECONDS = 10000;

const el = {};
let lastMode = null;
let lastButton = '';
let lastDots = '';

function breathCue() {
  const phase = Date.now() % BREATH_CYCLE;
  return phase < 4000 ? 'Hít vào' : phase < 5000 ? 'Giữ' : 'Thở ra';
}

export function tick() {
  const { mode } = app.timer;
  const running = isRunning();
  const left = remaining();
  if (running && left <= 0) {
    finish(false);
    return;
  }
  const text = formatCountdown(left);
  const progress = clamp(1 - left / duration(mode), 0, 1);
  favicon(progress, running);
  tickMusic();
  updatePip(false);
  if (!isBlinking()) document.title = `${running ? `${text} · ` : ''}${MODE_NAME[mode]}`;
  if (document.hidden) return;
  const angle = (1 - progress) * 2 * Math.PI;
  el.ring.style.strokeDashoffset = String(CIRCUMFERENCE * progress);
  el.tip.setAttribute('cx', String(100 + RADIUS * Math.cos(angle)));
  el.tip.setAttribute('cy', String(100 + RADIUS * Math.sin(angle)));
  setDigits(el.time, text);
  el.time.classList.toggle('end', running && left <= FINAL_SECONDS);
  if (mode !== 'focus') el.label.textContent = running ? breathCue() : 'Thư giãn';
}

function movePill() {
  const tab = $('.tab[aria-selected=true]');
  if (!tab) return;
  el.pill.style.width = `${tab.offsetWidth}px`;
  el.pill.style.transform = `translate(${tab.offsetLeft}px,${tab.offsetTop}px)`;
  const bar = el.pill.parentNode;
  if (bar.classList.contains('ready')) return;
  requestAnimationFrame(() => requestAnimationFrame(() => bar.classList.add('ready')));
}

function renderControls() {
  const { timer } = app;
  const key = timer.st;
  if (key !== lastButton) {
    lastButton = key;
    el.go.innerHTML = isRunning() ? `${ICONS.pause}Dừng` : `${ICONS.play}${timer.st === 'paused' ? 'Tiếp' : 'Bắt đầu'}`;
  }
  const done = timer.cyc % app.settings.every;
  const dots = Array.from(
    { length: app.settings.every },
    (_, index) => `<i class="${index < done || (timer.mode === 'long' && timer.cyc) ? 'on' : ''}"></i>`,
  ).join('');
  if (dots === lastDots) return;
  lastDots = dots;
  el.dots.innerHTML = dots;
}

export function render() {
  const { timer } = app;
  const body = document.body;
  const running = isRunning();
  const wasRunning = body.classList.contains('run');
  body.dataset.m = timer.mode;
  body.classList.toggle('run', running);
  body.classList.toggle('paused', timer.st === 'paused');
  if (running && !wasRunning) el.breath.style.animationDelay = `${-(Date.now() % BREATH_CYCLE) / 1000}s`;
  if (running !== wasRunning) bubbles(running);
  if (lastMode !== null && lastMode !== timer.mode) {
    resetDigits();
    replayClass(el.time, 'swap');
  }
  lastMode = timer.mode;
  $$('.tab').forEach((tab) => tab.setAttribute('aria-selected', String(tab.dataset.mode === timer.mode)));
  movePill();
  renderControls();
  if (timer.mode === 'focus') el.label.textContent = activeTask()?.n || '';
  renderTasks();
  renderStats();
  renderNotes();
  el.themeColor.content = MODE_COLOR[timer.mode];
  updatePip(true);
  syncWithTimer(timer.mode, running);
  syncAmbient();
  tick();
}

export function toggleZen() {
  const on = document.body.classList.toggle('zen');
  const root = document.documentElement;
  if (on) root.requestFullscreen?.().catch(() => {});
  else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}

export const resetTimer = () => withUndo('Đã đặt lại', () => setMode(app.timer.mode, false));

export const skipSession = () => withUndo('Đã bỏ qua phiên', () => finish(true), { force: true });

export function switchMode(mode) {
  if (app.timer.mode === mode) return;
  withUndo(`Đã chuyển sang ${MODE_NAME[mode]}`, () => setMode(mode, false));
}

export function initView() {
  Object.assign(el, {
    ring: $('#ring'),
    tip: $('#tip'),
    time: $('#time'),
    label: $('#lbl'),
    pill: $('#pill'),
    go: $('#go'),
    dots: $('#dots'),
    breath: $('#breath'),
    themeColor: $('meta[name=theme-color]'),
  });
  el.ring.style.strokeDasharray = String(CIRCUMFERENCE);
  el.go.onclick = () => {
    toggle();
    replayClass(el.go, 'press');
  };
  $('#reset').onclick = resetTimer;
  $('#skip').onclick = skipSession;
  $('#zen').onclick = toggleZen;
  $$('.tab').forEach((tab) => {
    tab.onclick = () => switchMode(tab.dataset.mode);
  });
  addEventListener('resize', movePill);
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) document.body.classList.remove('zen');
  });
  document.fonts?.ready.then(() => {
    movePill();
    resetDigits();
    tick();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    stopBlink();
    tick();
    if (isRunning()) keepAwake(true);
  });
}
