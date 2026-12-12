import { $ } from '../core/dom.js';

const TOAST_TIME = 2600;
const UNDO_TIME = 6000;

let toastTimer = 0;

export function toast(message, undo) {
  const element = $('#toast');
  const button = element.querySelector('button');
  element.querySelector('span').textContent = message;
  button.hidden = !undo;
  button.onclick = undo
    ? () => {
        undo();
        element.classList.remove('show');
      }
    : null;
  element.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove('show'), undo ? UNDO_TIME : TOAST_TIME);
}

export function announce(message) {
  const element = $('#sr');
  element.textContent = '';
  setTimeout(() => {
    element.textContent = message;
  }, 50);
}
