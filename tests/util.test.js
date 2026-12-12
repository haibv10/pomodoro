import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MINUTE } from '../src/core/config.js';
import { clamp, clockTime, dayKey, formatCountdown, formatDuration, pad2, random } from '../src/core/util.js';

test('clamp giữ giá trị trong khoảng và ưu tiên min khi khoảng ngược', () => {
  assert.equal(clamp(5, 1, 3), 3);
  assert.equal(clamp(-2, 1, 3), 1);
  assert.equal(clamp(2, 1, 3), 2);
  assert.equal(clamp(5, 8, 3), 8);
});

test('random nằm trong khoảng', () => {
  for (let i = 0; i < 200; i++) {
    const value = random(2, 4);
    assert.ok(value >= 2 && value < 4);
  }
});

test('pad2 và dayKey', () => {
  assert.equal(pad2(7), '07');
  assert.equal(pad2(12), '12');
  assert.equal(dayKey(new Date(2026, 0, 5)), '2026-01-05');
  assert.equal(dayKey(new Date(2026, 11, 31)), '2026-12-31');
});

test('clockTime theo giờ địa phương', () => {
  assert.equal(clockTime(new Date(2026, 0, 1, 9, 5).getTime()), '09:05');
});

test('formatCountdown làm tròn lên giây và thêm giờ khi cần', () => {
  assert.equal(formatCountdown(25 * MINUTE), '25:00');
  assert.equal(formatCountdown(59001), '01:00');
  assert.equal(formatCountdown(1), '00:01');
  assert.equal(formatCountdown(0), '00:00');
  assert.equal(formatCountdown(3725000), '1:02:05');
});

test('formatDuration cho thời lượng bài hát', () => {
  assert.equal(formatDuration(65), '1:05');
  assert.equal(formatDuration(3725), '1:02:05');
  assert.equal(formatDuration(-4), '0:00');
  assert.equal(formatDuration(undefined), '0:00');
});
