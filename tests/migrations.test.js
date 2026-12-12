import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DATA_VERSION, migrate } from '../src/core/migrations.js';

test('dữ liệu chưa có phiên bản được chuyển qua mọi bước', () => {
  const result = migrate({ cfg: { amb: 'yt' }, music: { breakList: 'l1', sync: false } });
  assert.equal(result.v, DATA_VERSION);
  assert.equal(result.cfg.amb, 'none');
  assert.deepEqual(result.music, { breakList: 'l1', sync: true, breakMode: 'list' });
});

test('dữ liệu bản trước có syncV giữ nguyên lựa chọn đồng bộ', () => {
  const result = migrate({ music: { sync: false, breakMode: 'play', syncV: 2 } });
  assert.deepEqual(result.music, { sync: false, breakMode: 'play' });
});

test('dữ liệu đã ở phiên bản mới nhất không bị đổi', () => {
  const data = { v: DATA_VERSION, cfg: { amb: 'yt' }, music: { sync: false } };
  assert.deepEqual(migrate(data), data);
});

test('chỉ chạy các bước sau phiên bản đã lưu', () => {
  const result = migrate({ v: 1, cfg: { amb: 'yt' }, music: { sync: false } });
  assert.equal(result.cfg.amb, 'yt');
  assert.equal(result.music.sync, true);
});

test('không sửa dữ liệu gốc và bỏ qua phiên bản không hợp lệ', () => {
  const data = { v: 'x', music: null };
  const result = migrate(data);
  assert.deepEqual(data, { v: 'x', music: null });
  assert.equal(result.v, DATA_VERSION);
  assert.deepEqual(migrate({ v: 99 }), { v: DATA_VERSION });
});
