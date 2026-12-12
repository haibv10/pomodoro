// Hiệu ứng: pháo giấy, chữ bay, bong bóng, số cuộn, favicon động
import { $, RM, app, COLOR } from './store.js';

export function confetti(n) {
  if (RM.matches) return;
  const c = $('#fx'), x = c.getContext('2d'), k = devicePixelRatio || 1;
  const W = (c.width = innerWidth * k), H = (c.height = innerHeight * k);
  const cols = ['#fff', '#ff6b55', '#ffd166', '#06d6a0', '#8f8aff', '#4fb3f0'];
  const P = Array.from({ length: n }, () => ({
    x: W / 2, y: H * .42, vx: (Math.random() - .5) * 16 * k, vy: (-Math.random() * 14 - 4) * k,
    r: Math.random() * 3, vr: (Math.random() - .5) * .3, w: (6 + Math.random() * 6) * k, h: (3 + Math.random() * 4) * k,
    c: cols[(Math.random() * cols.length) | 0],
  }));
  const t0 = performance.now();
  (function f(t) {
    x.clearRect(0, 0, W, H);
    const life = 1 - (t - t0) / 2600;
    if (life <= 0) return;
    x.globalAlpha = Math.min(1, life * 2);
    for (const p of P) {
      p.vy += .35 * k; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); x.restore();
    }
    requestAnimationFrame(f);
  })(t0);
}
export function floatTxt(t) {
  const e = document.createElement('div');
  e.className = 'plus'; e.textContent = t;
  document.body.appendChild(e);
  setTimeout(() => e.remove(), 1900);
}
export function celebrate(goal) {
  confetti(goal ? 220 : 90);
  floatTxt(goal ? 'Đạt mục tiêu hôm nay!' : '+1 pomodoro');
}

// bong bóng nhẹ trôi lên trong vùng đồng hồ khi đang chạy
let bubT = 0;
export function bubbles(on) {
  clearInterval(bubT);
  if (!on || RM.matches) return;
  const hero = $('.hero');
  bubT = setInterval(() => {
    if (document.hidden || hero.querySelectorAll('.bub').length > 14) return;
    const b = document.createElement('i'), s = 8 + Math.random() * 28;
    b.className = 'bub';
    Object.assign(b.style, { width: s + 'px', height: s + 'px', left: Math.random() * 100 + '%', animationDuration: 8 + Math.random() * 8 + 's' });
    b.style.setProperty('--dx', (Math.random() - .5) * 120 + 'px');
    hero.appendChild(b);
    b.addEventListener('animationend', () => b.remove());
  }, 900);
}

// đồng hồ: mỗi chữ số là một ô, chỉ ô đổi giá trị mới cuộn
let cells = [];
export function setTime(el, str) {
  if (RM.matches) { if (el.textContent !== str) { el.textContent = str; cells = []; } return; }
  if (cells.length !== str.length) {
    el.innerHTML = [...str].map((c) => `<span class="${c === ':' ? 'c' : 'd'}">${c}</span>`).join('');
    cells = [...el.children];
    return;
  }
  [...str].forEach((c, i) => {
    const s = cells[i];
    if (s.textContent !== c) { s.textContent = c; s.classList.remove('roll'); void s.offsetWidth; s.classList.add('roll'); }
  });
}
export const resetTime = () => { cells = []; };

// favicon vẽ vòng tiến độ theo màu chế độ
let favLast = '';
export function favicon(frac, running) {
  const key = app.S.mode + Math.round(frac * 60) + running;
  if (key === favLast) return;
  favLast = key;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), col = COLOR[app.S.mode];
  x.fillStyle = col; x.beginPath(); x.arc(32, 32, 30, 0, 7); x.fill();
  x.strokeStyle = 'rgba(255,255,255,.3)'; x.lineWidth = 7; x.beginPath(); x.arc(32, 32, 21, 0, 7); x.stroke();
  x.strokeStyle = '#fff'; x.lineCap = 'round'; x.beginPath(); x.arc(32, 32, 21, -Math.PI / 2, -Math.PI / 2 + Math.max(.02, frac) * Math.PI * 2); x.stroke();
  if (!running) { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(27, 23); x.lineTo(41, 32); x.lineTo(27, 41); x.fill(); }
  $('#favicon').href = c.toDataURL('image/png');
}

// thông báo nhỏ ở đáy màn hình, tuỳ chọn nút Hoàn tác
let toastT = 0;
export function toast(msg, undo) {
  const el = $('#toast'), btn = el.querySelector('button');
  el.querySelector('span').textContent = msg;
  btn.hidden = !undo;
  btn.onclick = undo ? () => { undo(); el.classList.remove('show'); } : null;
  el.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove('show'), undo ? 6000 : 2600);
}
// đọc cho trình đọc màn hình
export function announce(msg) {
  const el = $('#sr');
  el.textContent = '';
  setTimeout(() => (el.textContent = msg), 50);
}
