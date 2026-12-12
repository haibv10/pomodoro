import { $ } from '../core/dom.js';
import { clamp } from '../core/util.js';

const MARGIN = 8;
const RATIO = 0.5625;
const MIN_WIDTH = 260;
const MAX_WIDTH = 1280;
const DRAG_THRESHOLD = 4;

export function initVideoBox() {
  const box = $('#vbox');
  const bigButton = $('#npBig');
  const drag = { mode: null, moved: false, startX: 0, startY: 0, left: 0, top: 0, width: 0 };
  let saved = null;

  const isBig = () => box.classList.contains('big');

  const clearPosition = () => {
    ['left', 'top', 'bottom', '--w'].forEach((property) => box.style.removeProperty(property));
  };

  const place = (left, top, width) => {
    if (width != null) box.style.setProperty('--w', `${width}px`);
    Object.assign(box.style, { left: `${left}px`, top: `${top}px`, bottom: 'auto' });
  };

  const fit = () => {
    if (!isBig() || !box.style.top) return;
    const width = Math.min(parseFloat(box.style.getPropertyValue('--w')) || box.offsetWidth, innerWidth - 2 * MARGIN);
    const height = width * RATIO;
    place(
      clamp(parseFloat(box.style.left), MARGIN, innerWidth - width - MARGIN),
      clamp(parseFloat(box.style.top), MARGIN, innerHeight - height - MARGIN),
      width,
    );
  };

  const toggleBig = () => {
    const big = box.classList.toggle('big');
    bigButton.setAttribute('aria-pressed', String(big));
    clearPosition();
    if (!big || !saved) return;
    box.style.setProperty('--w', saved.width);
    Object.assign(box.style, { left: saved.left, top: saved.top, bottom: 'auto' });
    fit();
  };

  const onDown = (mode) => (event) => {
    if (event.target.closest('button') || !isBig()) return;
    const rect = box.getBoundingClientRect();
    Object.assign(drag, {
      mode,
      moved: false,
      startX: event.clientX,
      startY: event.clientY,
      left: rect.left,
      top: rect.top,
      width: rect.width,
    });
    box.classList.add('drag');
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  };

  const onMove = (event) => {
    if (!drag.mode) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    drag.moved = true;
    if (drag.mode === 'move') {
      place(
        clamp(drag.left + dx, MARGIN, innerWidth - box.offsetWidth - MARGIN),
        clamp(drag.top + dy, MARGIN, innerHeight - box.offsetHeight - MARGIN),
      );
      return;
    }
    const maxWidth = Math.min(innerWidth - drag.left - MARGIN, (innerHeight - drag.top - MARGIN) / RATIO, MAX_WIDTH);
    place(drag.left, drag.top, clamp(drag.width + Math.max(dx, dy / RATIO), MIN_WIDTH, maxWidth));
  };

  const onUp = () => {
    if (!drag.mode) return;
    drag.mode = null;
    box.classList.remove('drag');
    if (!drag.moved || !box.style.top) return;
    saved = {
      left: box.style.left,
      top: box.style.top,
      width: box.style.getPropertyValue('--w') || `${box.offsetWidth}px`,
    };
  };

  bigButton.onclick = toggleBig;
  $('#vShrink').onclick = toggleBig;
  $('#vShield').onclick = toggleBig;
  for (const [handle, mode] of [
    [$('#vGrip'), 'move'],
    [$('#vResize'), 'size'],
  ]) {
    handle.addEventListener('pointerdown', onDown(mode));
    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onUp);
    handle.addEventListener('pointercancel', onUp);
  }
  $('#vGrip').addEventListener('dblclick', () => {
    saved = null;
    clearPosition();
  });
  addEventListener('resize', fit);
}
