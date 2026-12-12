import { $ } from '../core/dom.js';
import { toggle } from '../timer/timer.js';
import { next, previous } from '../music/player.js';
import { openMusic, toggleMusic } from '../music/library.js';
import { toggleFromMusic } from '../music/sync.js';
import { pipSupported, togglePip } from './pip.js';
import { isSettingsOpen, openSettings, toggleAmbient } from './settings.js';
import { resetTimer, skipSession, switchMode, toggleZen } from './view.js';

const EDITABLE = /^(INPUT|TEXTAREA|SELECT)$/;
const ACTIVATABLE = 'button, a, summary, [role=switch], [role=tab]';

const MUSIC_KEYS = {
  k: toggleFromMusic,
  '.': () => next(),
  ',': previous,
  l: toggleMusic,
};

const TIMER_KEYS = {
  ' ': toggle,
  r: resetTimer,
  s: skipSession,
  f: toggleZen,
  m: toggleAmbient,
  p: () => pipSupported() && togglePip(),
  n: () => $('#tin').focus(),
  '?': () => $('#keys').showModal(),
  1: () => switchMode('focus'),
  2: () => switchMode('short'),
  3: () => switchMode('long'),
};

const musicOpen = () => document.body.classList.contains('mus-on');

function closeOverlay() {
  if (musicOpen()) openMusic(false);
  else if (isSettingsOpen()) openSettings(false);
  else document.body.classList.remove('zen');
}

function ignored(event) {
  const { target } = event;
  return (
    EDITABLE.test(target.tagName) ||
    target.isContentEditable ||
    event.isComposing ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    isSettingsOpen() ||
    $('#keys').open ||
    ((event.key === ' ' || event.key === 'Enter') && target.closest(ACTIVATABLE))
  );
}

function onKeyDown(event) {
  if (event.key === 'Escape') {
    closeOverlay();
    return;
  }
  if (ignored(event)) return;
  const key = event.key.toLowerCase();
  const action = MUSIC_KEYS[key] || (!musicOpen() && TIMER_KEYS[key]);
  if (!action) return;
  event.preventDefault();
  action();
}

export function initShortcuts() {
  document.addEventListener('keydown', onKeyDown);
}
