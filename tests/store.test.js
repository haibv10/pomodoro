import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_MUSIC, DEFAULT_SETTINGS, MINUTE, STEPPERS } from '../src/core/config.js';
import { DATA_VERSION } from '../src/core/migrations.js';
import { app, duration, hydrate, remaining, serialize } from '../src/core/store.js';

test('hydrate đọc dữ liệu đầy đủ và serialize trả lại đúng khoá cũ', () => {
  const data = {
    v: DATA_VERSION,
    cfg: { ...DEFAULT_SETTINGS, focus: 50, goal: 6 },
    S: { mode: 'short', st: 'paused', end: 0, left: 120000, cyc: 2, started: 1 },
    tasks: [{ id: 1, n: 'Học', e: 2, d: 1, ok: false }],
    act: 1,
    log: { '2026-12-13': { p: 3, m: 75 } },
    hist: [{ s: 1, e: 2, m: 'focus', t: 'Học' }],
    notes: ['ghi chú'],
    music: { ...DEFAULT_MUSIC, vol: 40 },
  };
  hydrate(structuredClone(data));
  assert.equal(remaining(), 120000);
  assert.deepEqual(serialize(true), data);
  const { S, act, ...exported } = data;
  assert.deepEqual(serialize(false), exported);
});

test('hydrate chuyển dữ liệu bản cũ sang định dạng mới', () => {
  hydrate({
    cfg: { focus: 999, short: 0, every: '3', amb: 'yt' },
    S: { mode: 'khac', st: 'lạ' },
    music: { breakList: 'l1', sync: false },
  });
  assert.equal(app.settings.focus, STEPPERS.find((stepper) => stepper.key === 'focus').max);
  assert.equal(app.settings.short, DEFAULT_SETTINGS.short);
  assert.equal(app.settings.every, 3);
  assert.equal(app.settings.amb, 'none');
  assert.equal(app.timer.mode, 'focus');
  assert.equal(app.timer.st, 'idle');
  assert.equal(app.music.sync, true);
  assert.equal(app.music.breakMode, 'list');
  assert.equal('syncV' in app.music, false);
});

test('hydrate bỏ qua dữ liệu sai kiểu', () => {
  hydrate({ tasks: 'x', notes: null, hist: {}, log: 5 });
  assert.deepEqual(app.tasks, []);
  assert.deepEqual(app.notes, []);
  assert.deepEqual(app.history, []);
  assert.deepEqual(app.log, {});
  assert.equal(app.activeTaskId, null);
});

test('duration theo cài đặt từng chế độ', () => {
  hydrate({ cfg: { focus: 30, short: 7, long: 20 } });
  assert.equal(duration('focus'), 30 * MINUTE);
  assert.equal(duration('short'), 7 * MINUTE);
  assert.equal(duration('long'), 20 * MINUTE);
});
