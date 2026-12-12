import { AMBIENTS, BELLS, MINUTE, MODE_NAME, PRESETS, STEPPERS } from '../core/config.js';
import { $, $$, escapeHtml, replayClass, setInert } from '../core/dom.js';
import { app, changes, duration, hydrate, isRunning, save, serialize } from '../core/store.js';
import { clamp } from '../core/util.js';
import { isAmbientOn, previewAmbient, setAmbientVolume, syncAmbient } from '../audio/ambient.js';
import { ring } from '../audio/bell.js';
import { customTrack, setCustomTrack } from '../audio/custom-track.js';
import { setMode } from '../timer/timer.js';
import { toast } from './feedback.js';
import { onRestore, withUndo } from './undo.js';

const HOLD_DELAY = 420;
const HOLD_REPEAT = 90;
const FILE_LABEL_LIMIT = 18;

const presetActive = (preset) => Object.entries(preset.values).every(([key, value]) => app.settings[key] === value);

const chip = (attribute, key, label, pressed) =>
  `<button class="chip" data-${attribute}="${key}" aria-pressed="${pressed}">${label}</button>`;

function ambientLabel(item) {
  const name = customTrack.name;
  if (item.key !== 'file' || !name) return item.label;
  return escapeHtml(name.length > FILE_LABEL_LIMIT ? `${name.slice(0, FILE_LABEL_LIMIT - 2)}…` : name);
}

function renderPresetState() {
  $$('#pres .chip').forEach((button, index) =>
    button.setAttribute('aria-pressed', String(presetActive(PRESETS[index]))),
  );
}

export function renderSettings() {
  const { settings } = app;
  const notifications = window.Notification;
  $('#pres').innerHTML = PRESETS.map(
    (preset, index) =>
      `<button class="chip num" data-pre="${index}" aria-pressed="${presetActive(preset)}">${preset.label}</button>`,
  ).join('');
  $('#bells').innerHTML = BELLS.map((bell) => chip('bell', bell.key, bell.label, settings.sound === bell.key)).join('');
  $('#ambs').innerHTML = AMBIENTS.map((item) =>
    chip('amb', item.key, ambientLabel(item), settings.amb === item.key),
  ).join('');
  $('#steps').innerHTML = STEPPERS.map(
    ({ key, label, unit }) =>
      `<div class="stp" data-k="${key}"><span>${label}</span><button data-d="-1" aria-label="Giảm ${label}">−</button><output class="num">${settings[key]}${unit}</output><button data-d="1" aria-label="Tăng ${label}">+</button></div>`,
  ).join('');
  $$('.sw[data-k]').forEach((button) =>
    button.setAttribute('aria-checked', String(Boolean(settings[button.dataset.k]))),
  );
  $('#notifB').setAttribute('aria-checked', String(Boolean(settings.notif && notifications?.permission === 'granted')));
  $$('[data-r]').forEach((input) => {
    input.value = String(settings[input.dataset.r]);
  });
}

let settingsOpener = null;

export function openSettings(on) {
  if (on === document.body.classList.contains('set')) return;
  const drawer = $('#drawer');
  document.body.classList.toggle('set', on);
  drawer.setAttribute('aria-hidden', String(!on));
  drawer.inert = !on;
  setInert('.hero, .band.hide-z, #np, #vbox', on);
  if (on) {
    settingsOpener = document.activeElement;
    renderSettings();
    $('#closeSet').focus();
    return;
  }
  (settingsOpener?.isConnected ? settingsOpener : $('#openSet')).focus();
}

export const isSettingsOpen = () => document.body.classList.contains('set');

export function toggleAmbient() {
  const { settings } = app;
  if (isAmbientOn()) settings.amb = 'none';
  else {
    if (settings.amb === 'none') settings.amb = 'rain';
    previewAmbient();
  }
  save();
  renderSettings();
  changes.emit();
  const current = AMBIENTS.find((item) => item.key === settings.amb);
  toast(settings.amb === 'none' ? 'Âm nền: tắt' : `Âm nền: ${current.label}`);
}

function step(button) {
  const { settings, timer } = app;
  const { key, min, max, step: size, unit } = STEPPERS.find((item) => item.key === button.closest('.stp').dataset.k);
  const previous = settings[key];
  const value = clamp(previous + size * +button.dataset.d, min, max);
  if (value === previous) return;
  settings[key] = value;
  if (key === timer.mode && timer.st !== 'idle') {
    const delta = (value - previous) * MINUTE;
    if (isRunning()) timer.end = Math.max(Date.now() + 1000, timer.end + delta);
    else timer.left = Math.max(1000, timer.left + delta);
  }
  if (timer.st === 'idle' && key in MODE_NAME) timer.left = duration(timer.mode);
  const output = button.parentNode.querySelector('output');
  output.textContent = `${value}${unit}`;
  replayClass(output, 'roll');
  renderPresetState();
  save();
  changes.emit();
}

function bindSteppers() {
  const container = $('#steps');
  let holdTimer = 0;
  let repeatTimer = 0;
  const stopHold = () => {
    clearTimeout(holdTimer);
    clearInterval(repeatTimer);
  };
  container.addEventListener('pointerdown', (event) => {
    const button = event.target.closest('button[data-d]');
    if (!button) return;
    event.preventDefault();
    stopHold();
    step(button);
    holdTimer = setTimeout(() => {
      repeatTimer = setInterval(() => step(button), HOLD_REPEAT);
    }, HOLD_DELAY);
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((type) => container.addEventListener(type, stopHold));
  container.addEventListener('keydown', (event) => {
    const button = event.target.closest('button[data-d]');
    if (!button || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    step(button);
  });
}

function choosePreset(index) {
  const preset = PRESETS[index];
  withUndo(`Đã đổi sang ${preset.label}`, () => {
    Object.assign(app.settings, preset.values);
    app.timer.cyc = 0;
    renderSettings();
    setMode('focus', false);
  });
}

function chooseAmbient(key) {
  app.settings.amb = key;
  if (key === 'file' && !customTrack.url) $('#aFile').click();
  else if (key === 'none') syncAmbient(true);
  else previewAmbient();
  renderSettings();
  save();
  changes.emit();
}

function onDrawerClick(event) {
  const button = event.target.closest('button');
  if (!button) return;
  const { settings } = app;
  const { pre, bell, amb, k } = button.dataset;
  if (pre != null) choosePreset(+pre);
  else if (bell) {
    settings.sound = bell;
    renderSettings();
    ring();
    save();
  } else if (amb) chooseAmbient(amb);
  else if (k && button.matches('.sw')) {
    settings[k] = !settings[k];
    button.setAttribute('aria-checked', String(settings[k]));
    save();
    changes.emit();
  }
}

function toggleNotifications() {
  const button = $('#notifB');
  const notifications = window.Notification;
  if (!notifications) {
    button.textContent = 'Thông báo: không hỗ trợ';
    return;
  }
  if (app.settings.notif) {
    app.settings.notif = false;
    renderSettings();
    save();
    return;
  }
  Promise.resolve(notifications.requestPermission())
    .then((permission) => {
      app.settings.notif = permission === 'granted';
      if (!app.settings.notif) button.textContent = 'Thông báo: bị chặn';
      renderSettings();
      save();
    })
    .catch(() => {});
}

function bindAudioInputs() {
  $('#ambs').addEventListener('dblclick', (event) => {
    if (event.target.closest('[data-amb=file]')) $('#aFile').click();
  });
  $('#aFile').onchange = (event) => {
    const file = event.target.files[0];
    if (!file) return;
    setCustomTrack(file, true);
    app.settings.amb = 'file';
    renderSettings();
    save();
    previewAmbient();
  };
  $$('[data-r]').forEach((input) => {
    input.oninput = () => {
      const key = input.dataset.r;
      app.settings[key] = +input.value;
      if (key === 'ambVol') setAmbientVolume(app.settings.ambVol);
      save();
    };
  });
  $('[data-r=vol]').onchange = ring;
}

function bindDataTransfer() {
  const field = $('#io');
  const status = $('#ioS');
  $('#bExp').onclick = () => {
    const text = JSON.stringify(serialize(false));
    const showManual = () => {
      field.hidden = false;
      field.value = text;
      field.select();
      status.textContent = 'Hãy tự sao chép';
    };
    if (!navigator.clipboard) {
      showManual();
      return;
    }
    navigator.clipboard.writeText(text).then(() => {
      status.textContent = 'Đã sao chép';
    }, showManual);
  };
  $('#bImp').onclick = () => {
    if (field.hidden || !field.value.trim()) {
      field.hidden = false;
      field.value = '';
      field.focus();
      status.textContent = 'Dán vào ô dưới rồi bấm lại';
      return;
    }
    try {
      const data = JSON.parse(field.value);
      if (!data || typeof data !== 'object') throw new Error('invalid');
      hydrate(data);
      app.timer.cyc = 0;
      renderSettings();
      setMode('focus', false);
      field.hidden = true;
      status.textContent = 'Đã nhập';
    } catch {
      status.textContent = 'Dữ liệu không hợp lệ';
    }
  };
}

export function initSettings() {
  $('#drawer').inert = true;
  $('#openSet').onclick = () => openSettings(true);
  $('#closeSet').onclick = () => openSettings(false);
  $('#scrim').onclick = () => openSettings(false);
  $('#bKeys').onclick = () => $('#keys').showModal();
  $('#drawer').addEventListener('click', onDrawerClick);
  $('#notifB').onclick = toggleNotifications;
  bindSteppers();
  bindAudioInputs();
  bindDataTransfer();
  onRestore(renderSettings);
  renderSettings();
}
