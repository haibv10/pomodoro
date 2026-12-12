import {
  DEFAULT_MUSIC,
  DEFAULT_SETTINGS,
  LEGACY_STORAGE_KEY,
  MINUTE,
  MODE_NAME,
  STEPPERS,
  STORAGE_KEY,
} from './config.js';
import { createSignal } from './signal.js';
import { clamp } from './util.js';

const SAVE_DELAY = 120;
const TIMER_STATES = ['idle', 'running', 'paused'];

export const app = {
  settings: { ...DEFAULT_SETTINGS },
  timer: { mode: 'focus', st: 'idle', end: 0, left: DEFAULT_SETTINGS.focus * MINUTE, cyc: 0, started: 0 },
  tasks: [],
  activeTaskId: null,
  log: {},
  history: [],
  notes: [],
  music: structuredClone(DEFAULT_MUSIC),
};

export const changes = createSignal();

export const duration = (mode) => app.settings[mode] * MINUTE;

export const isRunning = () => app.timer.st === 'running';

export const remaining = () => (isRunning() ? Math.max(0, app.timer.end - Date.now()) : app.timer.left);

export const activeTask = () => app.tasks.find((task) => task.id === app.activeTaskId);

const asArray = (value) => (Array.isArray(value) ? value : []);

export function hydrate(data) {
  app.settings = { ...DEFAULT_SETTINGS, ...data.cfg };
  if (data.S) Object.assign(app.timer, data.S);
  app.tasks = asArray(data.tasks);
  app.activeTaskId = data.act ?? app.tasks[0]?.id ?? null;
  app.log = data.log && typeof data.log === 'object' ? data.log : {};
  app.history = asArray(data.hist);
  app.notes = asArray(data.notes);
  app.music = { ...structuredClone(DEFAULT_MUSIC), ...data.music };
  migrate(data);
}

function migrate(data) {
  const { music, settings, timer } = app;
  if (data.music && !data.music.syncV) {
    Object.assign(music, { sync: true, breakMode: music.breakList ? 'list' : 'pause', syncV: 2 });
  }
  if (settings.amb === 'yt') settings.amb = 'none';
  for (const { key, min, max } of STEPPERS) {
    settings[key] = clamp(Math.round(+settings[key] || DEFAULT_SETTINGS[key]), min, max);
  }
  if (!(timer.mode in MODE_NAME)) timer.mode = 'focus';
  if (!TIMER_STATES.includes(timer.st)) timer.st = 'idle';
}

export function restore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    const data = JSON.parse(raw || 'null');
    if (data) hydrate(data);
  } catch {}
  if (app.timer.st === 'idle') app.timer.left = duration(app.timer.mode);
}

export function serialize(withTimer) {
  const { settings, timer, tasks, activeTaskId, log, history, notes, music } = app;
  const data = { cfg: settings, tasks, log, hist: history, notes, music };
  return withTimer ? { ...data, S: timer, act: activeTaskId } : data;
}

let saveTimer = 0;

export function flushSave() {
  if (!saveTimer) return;
  clearTimeout(saveTimer);
  saveTimer = 0;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(serialize(true)));
  } catch {}
}

export function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, SAVE_DELAY);
}
