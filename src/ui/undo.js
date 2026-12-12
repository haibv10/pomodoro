import { app, changes, isRunning, save } from '../core/store.js';
import { keepAwake } from '../timer/wake-lock.js';
import { toast } from './feedback.js';

const restoreListeners = new Set();

export const onRestore = (listener) => restoreListeners.add(listener);

function capture(scope) {
  const { tasks, notes, activeTaskId, timer, settings, log, history } = app;
  return structuredClone(scope === 'data' ? { tasks, notes, activeTaskId } : { timer, settings, log, history });
}

function restore(snapshot, scope) {
  if (scope === 'data') {
    Object.assign(app, snapshot);
  } else {
    if (app.history.length !== snapshot.history.length) {
      toast('Không hoàn tác được vì phiên đã kết thúc');
      return;
    }
    Object.assign(app.timer, snapshot.timer);
    app.settings = snapshot.settings;
    app.log = snapshot.log;
    if (isRunning()) {
      if (app.timer.end <= Date.now()) app.timer.end = Date.now() + 1000;
      keepAwake(true);
    }
    restoreListeners.forEach((listener) => listener());
  }
  save();
  changes.emit();
}

export function withUndo(message, action, { force = false, scope = 'timer' } = {}) {
  const undoable = force || app.timer.st !== 'idle';
  const snapshot = undoable && capture(scope);
  action();
  if (undoable) toast(message, () => restore(snapshot, scope));
}
