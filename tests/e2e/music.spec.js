import { appState, expect, test } from './fixtures.js';

test('mở màn hình Nhạc, tạo và đổi tên danh sách', async ({ page }) => {
  await page.click('#musB');
  await expect(page.locator('body')).toHaveClass(/\bmus-on\b/);
  await expect(page.locator('#shelves .mrow')).toHaveCount(8);
  await page.click('[data-newlist]');
  await expect(page.locator('#lname')).toHaveText('Danh sách 1');
  await page.locator('#lname').fill('Học bài');
  await page.locator('#lname').press('Enter');
  await page.click('[data-home]');
  await expect(page.locator('#lists .lc', { hasText: 'Học bài' })).toBeVisible();
  await expect(page.locator('#syncF .mchip')).toHaveText(['Bài đang nghe', 'Học bài']);
  await page.keyboard.press('Escape');
  await expect(page.locator('body')).not.toHaveClass(/\bmus-on\b/);
});

test('chọn danh sách cho giờ nghỉ được lưu', async ({ page }) => {
  await page.click('#musB');
  await page.click('[data-newlist]');
  await page.click('[data-home]');
  await page.click('#syncB [data-bm=list]');
  await expect(page.locator('#syncB [data-bm=list]')).toHaveAttribute('aria-pressed', 'true');
  const { music } = await appState(page);
  expect(music.breakMode).toBe('list');
  expect(music.breakList).toBe(music.lists[0].id);
});

test('xoá danh sách cần xác nhận', async ({ page }) => {
  await page.click('#musB');
  await page.click('[data-newlist]');
  await page.click('[data-dellist]');
  await expect(page.locator('[data-dellist] span')).toHaveText('Bấm lần nữa để xoá');
  await page.click('[data-dellist]');
  await expect(page.locator('#lists .lc:not(.new)')).toHaveCount(0);
});

test('tìm kiếm khi không có mạng báo lỗi và cho thử lại', async ({ page }) => {
  await page.click('#musB');
  await page.fill('#mq', 'lofi');
  await page.press('#mq', 'Enter');
  await expect(page.locator('#mres h2')).toHaveText('Chưa tìm được lúc này', { timeout: 15000 });
  await expect(page.locator('[data-again]')).toBeVisible();
});

test('gợi ý tìm kiếm khi không có mạng lấy từ bài đã nghe, không chèn script ngoài', async ({ page }) => {
  await page.evaluate(() => {
    const track = (id, title) => ({ id, title, author: 'Lofi Girl' });
    const data = {
      v: 2,
      music: { recent: [track('aaaaaaaaaaa', 'Lofi hip hop radio'), track('bbbbbbbbbbb', 'Piano for study')] },
    };
    localStorage.setItem('pomo.v2', JSON.stringify(data));
  });
  await page.reload();
  const scriptsBefore = await page.locator('script').count();
  await page.click('#musB');
  await page.locator('#mq').pressSequentially('lofi');
  await expect(page.locator('#sug button')).toHaveText(['Lofi hip hop radio'], { timeout: 15000 });
  expect(await page.locator('script').count()).toBe(scriptsBefore);
  await page.click('#sug button');
  await expect(page.locator('#mq')).toHaveValue('Lofi hip hop radio');
});
