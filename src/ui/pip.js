import { MODE_COLOR, MODE_NAME } from '../core/config.js';
import { $ } from '../core/dom.js';
import { app, duration, isRunning, remaining } from '../core/store.js';
import { formatCountdown } from '../core/util.js';
import { toggle } from '../timer/timer.js';

const STYLE = `
*{box-sizing:border-box;margin:0}
body{height:100vh;display:grid;place-content:center;text-align:center;color:#fff;font-family:"Space Grotesk","Be Vietnam Pro",system-ui,sans-serif;transition:background .5s;user-select:none}
#t{font-size:min(28vw,46vh);font-weight:700;font-variant-numeric:tabular-nums;line-height:1}
#m{font-size:14px;opacity:.85;margin-top:4px}
#b{position:fixed;inset:auto 8px 8px auto;width:36px;height:36px;border:0;border-radius:50%;background:rgba(255,255,255,.2);color:#fff;font-size:15px;cursor:pointer}
#bar{position:fixed;left:0;bottom:0;height:4px;background:#fff;transition:width .3s linear}`;

const pip = { window: null, time: null, mode: null, button: null, bar: null };

export const pipSupported = () => 'documentPictureInPicture' in window;

export async function togglePip() {
  if (pip.window) {
    pip.window.close();
    return;
  }
  try {
    pip.window = await window.documentPictureInPicture.requestWindow({ width: 260, height: 150 });
  } catch {
    pip.window = null;
    return;
  }
  const doc = pip.window.document;
  doc.head.innerHTML = `<style>${STYLE}</style>`;
  doc.body.innerHTML =
    '<div id="t"></div><div id="m"></div><button id="b" aria-label="Bắt đầu hoặc dừng"></button><div id="bar"></div>';
  Object.assign(pip, {
    time: doc.getElementById('t'),
    mode: doc.getElementById('m'),
    button: doc.getElementById('b'),
    bar: doc.getElementById('bar'),
  });
  pip.button.onclick = toggle;
  pip.window.addEventListener('pagehide', () => {
    pip.window = null;
    $('#pipB').setAttribute('aria-pressed', 'false');
  });
  $('#pipB').setAttribute('aria-pressed', 'true');
  updatePip(true);
}

export function updatePip(full) {
  if (!pip.window) return;
  const { mode } = app.timer;
  const left = remaining();
  pip.time.textContent = formatCountdown(left);
  pip.bar.style.width = `${(1 - left / duration(mode)) * 100}%`;
  if (!full) return;
  pip.window.document.body.style.background = MODE_COLOR[mode];
  pip.mode.textContent = MODE_NAME[mode];
  pip.button.textContent = isRunning() ? '❚❚' : '▶';
}

export function initPip() {
  if (!pipSupported()) return;
  const button = $('#pipB');
  button.hidden = false;
  button.onclick = togglePip;
}
