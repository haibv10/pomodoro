import { $, escapeHtml } from '../core/dom.js';
import { app, changes, save } from '../core/store.js';
import { ICONS } from './icons.js';
import { withUndo } from './undo.js';

const CONFIRM_TIME = 2500;
const CLEAR_LABEL = 'Xoá hết';

function commit() {
  save();
  changes.emit();
}

export function renderNotes() {
  $('#notes').innerHTML = app.notes
    .map(
      (note, index) =>
        `<li><span>${escapeHtml(note)}</span><button class="del" data-n="${index}" aria-label="Xoá">${ICONS.close}</button></li>`,
    )
    .join('');
}

const changeNotes = (message, action) =>
  withUndo(
    message,
    () => {
      action();
      commit();
    },
    { force: true, scope: 'data' },
  );

export function initNotes() {
  const input = $('#nin');
  const clearButton = $('#nClr');
  let confirmUntil = 0;
  let resetTimer = 0;

  $('#notef').onsubmit = (event) => {
    event.preventDefault();
    const note = input.value.trim();
    if (!note) return;
    app.notes.unshift(note);
    input.value = '';
    commit();
  };

  $('#notes').onclick = (event) => {
    const button = event.target.closest('[data-n]');
    if (button) changeNotes('Đã xoá ghi chú', () => app.notes.splice(+button.dataset.n, 1));
  };

  clearButton.onclick = () => {
    if (!app.notes.length) return;
    clearTimeout(resetTimer);
    if (Date.now() < confirmUntil) {
      confirmUntil = 0;
      clearButton.textContent = CLEAR_LABEL;
      changeNotes('Đã xoá hết ghi chú', () => {
        app.notes = [];
      });
      return;
    }
    confirmUntil = Date.now() + CONFIRM_TIME;
    clearButton.textContent = 'Bấm lần nữa';
    resetTimer = setTimeout(() => {
      clearButton.textContent = CLEAR_LABEL;
    }, CONFIRM_TIME);
  };
}
