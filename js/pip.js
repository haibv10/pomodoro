// Đồng hồ nổi trên mọi cửa sổ (Document Picture-in-Picture, Chrome/Edge 116+)
import { $, app, NAME, COLOR, fmt, left } from './store.js';
import { toggle } from './timer.js';

let win = null;
export const pipSupported = () => 'documentPictureInPicture' in window;

const CSS = `
*{box-sizing:border-box;margin:0}
body{height:100vh;display:grid;place-content:center;text-align:center;color:#fff;font-family:"Space Grotesk","Be Vietnam Pro",system-ui,sans-serif;transition:background .5s;user-select:none}
#t{font-size:min(28vw,46vh);font-weight:700;font-variant-numeric:tabular-nums;line-height:1}
#m{font-size:14px;opacity:.85;margin-top:4px}
#b{position:fixed;inset:auto 8px 8px auto;width:36px;height:36px;border:0;border-radius:50%;background:rgba(255,255,255,.2);color:#fff;font-size:15px;cursor:pointer}
#bar{position:fixed;left:0;bottom:0;height:4px;background:#fff;transition:width .3s linear}`;

export async function togglePip() {
  if (win) { win.close(); return; }
  try {
    win = await window.documentPictureInPicture.requestWindow({ width: 260, height: 150 });
  } catch { win = null; return; }
  const d = win.document;
  d.head.innerHTML = `<style>${CSS}</style>`;
  d.body.innerHTML = '<div id="t"></div><div id="m"></div><button id="b" aria-label="Bắt đầu hoặc dừng"></button><div id="bar"></div>';
  d.getElementById('b').onclick = () => toggle();
  win.addEventListener('pagehide', () => { win = null; $('#pipB').setAttribute('aria-pressed', 'false'); });
  $('#pipB').setAttribute('aria-pressed', 'true');
  updatePip(true);
}

export function updatePip(full) {
  if (!win) return;
  const d = win.document, S = app.S, l = left();
  d.getElementById('t').textContent = fmt(l);
  d.getElementById('bar').style.width = (1 - l / (app.cfg[S.mode] * 60000)) * 100 + '%';
  if (full) {
    d.body.style.background = COLOR[S.mode];
    d.getElementById('m').textContent = NAME[S.mode];
    d.getElementById('b').textContent = S.st === 'running' ? '❚❚' : '▶';
  }
}
