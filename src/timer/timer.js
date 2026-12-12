import { HISTORY_LIMIT, MINUTE } from '../core/config.js';
import { activeTask, app, changes, duration, isRunning, remaining, save } from '../core/store.js';
import { dayKey } from '../core/util.js';
import { ring } from '../audio/bell.js';
import { celebrate } from '../ui/effects.js';
import { announce } from '../ui/feedback.js';
import { alertAway } from './attention.js';
import { keepAwake } from './wake-lock.js';

function commit() {
  save();
  changes.emit();
}

export function setMode(mode, autoStart) {
  Object.assign(app.timer, { mode, st: 'idle', left: duration(mode), started: 0 });
  if (autoStart) {
    start();
    return;
  }
  keepAwake(false);
  commit();
}

export function start() {
  const { timer } = app;
  timer.started ||= Date.now();
  timer.end = Date.now() + timer.left;
  timer.st = 'running';
  keepAwake(true);
  commit();
}

export function pause() {
  app.timer.left = remaining();
  app.timer.st = 'paused';
  keepAwake(false);
  commit();
}

export function toggle() {
  if (isRunning()) pause();
  else start();
}

function record(isFocus) {
  const { timer, settings } = app;
  const now = Date.now();
  const length = duration(timer.mode);
  const task = activeTask();
  app.history.push({ s: timer.started || now - length, e: now, m: timer.mode, t: isFocus && task ? task.n : '' });
  if (app.history.length > HISTORY_LIMIT) app.history = app.history.slice(-HISTORY_LIMIT);
  ring();
  alertAway(isFocus ? 'Hết giờ tập trung' : 'Hết giờ nghỉ');
  announce(isFocus ? 'Hết giờ tập trung, bắt đầu nghỉ' : 'Hết giờ nghỉ, quay lại tập trung');
  if (!isFocus) return;
  const day = (app.log[dayKey(new Date())] ||= { p: 0, m: 0 });
  day.p += 1;
  day.m += length / MINUTE;
  if (task) task.d = (+task.d || 0) + 1;
  celebrate(day.p === settings.goal);
}

export function finish(skipped) {
  const { timer, settings } = app;
  const isFocus = timer.mode === 'focus';
  if (!skipped) record(isFocus);
  if (isFocus) {
    timer.cyc += 1;
    setMode(timer.cyc % settings.every === 0 ? 'long' : 'short', settings.autoB);
    return;
  }
  if (timer.mode === 'long') timer.cyc = 0;
  setMode('focus', settings.autoF);
}
