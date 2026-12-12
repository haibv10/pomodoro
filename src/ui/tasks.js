import { $, $$, escapeHtml } from '../core/dom.js';
import { app, changes, save } from '../core/store.js';
import { ICONS } from './icons.js';
import { withUndo } from './undo.js';

const MAX_ESTIMATE = 8;

let highlightId = null;

function commit() {
  save();
  changes.emit();
}

function taskItem(task) {
  const classes = [];
  if (task.id === app.activeTaskId) classes.push('act');
  if (task.ok) classes.push('done');
  if (task.id === highlightId) classes.push('new');
  return `<li data-id="${+task.id}" draggable="true" class="${classes.join(' ')}"><input type="checkbox" ${task.ok ? 'checked' : ''} aria-label="Xong"><span class="t">${escapeHtml(task.n)}</span><button class="est num" aria-label="Pomodoro đã làm trên dự kiến, bấm để tăng dự kiến">${+task.d || 0}/${+task.e || 1}</button><button class="del" aria-label="Xoá">${ICONS.close}</button></li>`;
}

export function renderTasks() {
  const { tasks } = app;
  $('#tasks').innerHTML = tasks.length ? tasks.map(taskItem).join('') : '<li class="empty">Chưa có việc nào</li>';
}

function addTask(event) {
  event.preventDefault();
  const input = $('#tin');
  const name = input.value.trim();
  if (!name) return;
  const task = { id: Date.now(), n: name, e: 1, d: 0, ok: false };
  app.tasks.push(task);
  app.activeTaskId ??= task.id;
  highlightId = task.id;
  input.value = '';
  commit();
  highlightId = null;
}

function removeTask(task) {
  withUndo(
    `Đã xoá “${task.n}”`,
    () => {
      app.tasks = app.tasks.filter((item) => item.id !== task.id);
      if (app.activeTaskId === task.id) app.activeTaskId = app.tasks[0]?.id ?? null;
      commit();
    },
    { force: true, scope: 'data' },
  );
}

function onTaskClick(event) {
  const item = event.target.closest('li[data-id]');
  if (!item) return;
  const task = app.tasks.find((entry) => entry.id === +item.dataset.id);
  if (!task) return;
  if (event.target.closest('.del')) {
    removeTask(task);
    return;
  }
  if (event.target.closest('.est')) task.e = (+task.e || 1) >= MAX_ESTIMATE ? 1 : (+task.e || 1) + 1;
  else if (event.target.type === 'checkbox') task.ok = event.target.checked;
  else app.activeTaskId = task.id;
  commit();
}

function bindReorder(list) {
  let dragId = null;
  const clearMarks = (...classes) => $$('#tasks li').forEach((item) => item.classList.remove(...classes));
  list.addEventListener('dragstart', (event) => {
    const item = event.target.closest('li[data-id]');
    if (!item) return;
    dragId = +item.dataset.id;
    item.classList.add('drag');
    event.dataTransfer.effectAllowed = 'move';
  });
  list.addEventListener('dragover', (event) => {
    if (dragId == null) return;
    event.preventDefault();
    clearMarks('over');
    event.target.closest('li')?.classList.add('over');
  });
  list.addEventListener('dragend', () => {
    dragId = null;
    clearMarks('drag', 'over');
  });
  list.addEventListener('drop', (event) => {
    event.preventDefault();
    const item = event.target.closest('li[data-id]');
    if (!item || dragId == null) return;
    const { tasks } = app;
    const from = tasks.findIndex((task) => task.id === dragId);
    const to = tasks.findIndex((task) => task.id === +item.dataset.id);
    if (from < 0 || to < 0 || from === to) return;
    tasks.splice(to, 0, tasks.splice(from, 1)[0]);
    commit();
  });
}

export function initTasks() {
  const list = $('#tasks');
  $('#addf').onsubmit = addTask;
  list.onclick = onTaskClick;
  bindReorder(list);
}
