import { MODE_COLOR } from '../core/config.js';
import { $, reducedMotion } from '../core/dom.js';
import { app } from '../core/store.js';
import { random } from '../core/util.js';

const CONFETTI_COLORS = ['#fff', '#ff6b55', '#ffd166', '#06d6a0', '#8f8aff', '#4fb3f0'];
const CONFETTI_LIFE = 2600;
const BUBBLE_LIMIT = 14;
const FULL_TURN = Math.PI * 2;

export function confetti(count) {
  if (reducedMotion.matches) return;
  const canvas = $('#fx');
  const context = canvas.getContext('2d');
  const scale = devicePixelRatio || 1;
  const width = (canvas.width = innerWidth * scale);
  const height = (canvas.height = innerHeight * scale);
  const pieces = Array.from({ length: count }, () => ({
    x: width / 2,
    y: height * 0.42,
    vx: random(-8, 8) * scale,
    vy: random(-18, -4) * scale,
    angle: random(0, 3),
    spin: random(-0.15, 0.15),
    w: random(6, 12) * scale,
    h: random(3, 7) * scale,
    color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
  }));
  const startedAt = performance.now();

  const frame = (now) => {
    context.clearRect(0, 0, width, height);
    const life = 1 - (now - startedAt) / CONFETTI_LIFE;
    if (life <= 0) return;
    context.globalAlpha = Math.min(1, life * 2);
    for (const piece of pieces) {
      piece.vy += 0.35 * scale;
      piece.vx *= 0.99;
      piece.x += piece.vx;
      piece.y += piece.vy;
      piece.angle += piece.spin;
      context.setTransform(1, 0, 0, 1, piece.x, piece.y);
      context.rotate(piece.angle);
      context.fillStyle = piece.color;
      context.fillRect(-piece.w / 2, -piece.h / 2, piece.w, piece.h);
    }
    context.setTransform(1, 0, 0, 1, 0, 0);
    requestAnimationFrame(frame);
  };
  frame(startedAt);
}

export function floatText(text) {
  const element = document.createElement('div');
  element.className = 'plus';
  element.textContent = text;
  document.body.appendChild(element);
  setTimeout(() => element.remove(), 1900);
}

export function celebrate(goalReached) {
  confetti(goalReached ? 220 : 90);
  floatText(goalReached ? 'Đạt mục tiêu hôm nay!' : '+1 pomodoro');
}

let bubbleTimer = 0;

export function bubbles(on) {
  clearInterval(bubbleTimer);
  if (!on || reducedMotion.matches) return;
  const hero = $('.hero');
  bubbleTimer = setInterval(() => {
    if (document.hidden || hero.querySelectorAll('.bub').length > BUBBLE_LIMIT) return;
    const bubble = document.createElement('i');
    const size = `${random(8, 36)}px`;
    bubble.className = 'bub';
    Object.assign(bubble.style, {
      width: size,
      height: size,
      left: `${random(0, 100)}%`,
      animationDuration: `${random(8, 16)}s`,
    });
    bubble.style.setProperty('--dx', `${random(-60, 60)}px`);
    bubble.addEventListener('animationend', () => bubble.remove());
    hero.appendChild(bubble);
  }, 900);
}

let digits = [];

export function setDigits(element, text) {
  if (reducedMotion.matches) {
    if (element.textContent !== text) {
      element.textContent = text;
      digits = [];
    }
    return;
  }
  if (digits.length !== text.length) {
    element.innerHTML = [...text].map((char) => `<span class="${char === ':' ? 'c' : 'd'}">${char}</span>`).join('');
    digits = [...element.children];
    return;
  }
  [...text].forEach((char, index) => {
    const cell = digits[index];
    if (cell.textContent === char) return;
    cell.textContent = char;
    cell.classList.remove('roll');
    void cell.offsetWidth;
    cell.classList.add('roll');
  });
}

export function resetDigits() {
  digits = [];
}

let faviconCanvas = null;
let faviconKey = '';

export function favicon(progress, running) {
  const mode = app.timer.mode;
  const key = `${mode}${Math.round(progress * 60)}${running}`;
  if (key === faviconKey) return;
  faviconKey = key;
  if (!faviconCanvas) {
    faviconCanvas = document.createElement('canvas');
    faviconCanvas.width = faviconCanvas.height = 64;
  }
  const context = faviconCanvas.getContext('2d');
  context.clearRect(0, 0, 64, 64);
  context.fillStyle = MODE_COLOR[mode];
  context.beginPath();
  context.arc(32, 32, 30, 0, FULL_TURN);
  context.fill();
  context.lineWidth = 7;
  context.strokeStyle = 'rgba(255,255,255,.3)';
  context.beginPath();
  context.arc(32, 32, 21, 0, FULL_TURN);
  context.stroke();
  context.strokeStyle = '#fff';
  context.lineCap = 'round';
  context.beginPath();
  context.arc(32, 32, 21, -Math.PI / 2, -Math.PI / 2 + Math.max(0.02, progress) * FULL_TURN);
  context.stroke();
  if (!running) {
    context.fillStyle = '#fff';
    context.beginPath();
    context.moveTo(27, 23);
    context.lineTo(41, 32);
    context.lineTo(27, 41);
    context.fill();
  }
  $('#favicon').href = faviconCanvas.toDataURL('image/png');
}
