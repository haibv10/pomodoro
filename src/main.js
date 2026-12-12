import { changes, flushSave, restore } from './core/store.js';
import { loadCustomTrack } from './audio/custom-track.js';
import { initLibrary } from './music/library.js';
import { initPlayer } from './music/player.js';
import { initMusicSync } from './music/sync.js';
import { initVideoBox } from './music/video-box.js';
import { initNotes } from './ui/notes.js';
import { initPip } from './ui/pip.js';
import { initSettings, renderSettings } from './ui/settings.js';
import { initShortcuts } from './ui/shortcuts.js';
import { initTasks } from './ui/tasks.js';
import { initView, render, tick } from './ui/view.js';

const TICK_INTERVAL = 250;

function startClock() {
  try {
    const source = `setInterval(() => postMessage(0), ${TICK_INTERVAL});`;
    const worker = new Worker(URL.createObjectURL(new Blob([source], { type: 'text/javascript' })));
    worker.onmessage = () => tick();
  } catch {
    setInterval(tick, TICK_INTERVAL);
  }
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

restore();
changes.subscribe(render);
initView();
initTasks();
initNotes();
initSettings();
initPlayer();
initVideoBox();
initMusicSync();
initLibrary();
initShortcuts();
initPip();
loadCustomTrack().then((loaded) => loaded && renderSettings());
addEventListener('pagehide', flushSave);
render();
startClock();
registerServiceWorker();
