import { appState, blurActive, expect, finishSessionSoon, test } from './fixtures.js';

test('chạy, dừng và tiếp tục đồng hồ', async ({ page }) => {
  await expect(page.locator('#time')).toHaveText('25:00');
  await page.click('#go');
  await expect(page.locator('body')).toHaveClass(/\brun\b/);
  await expect(page).toHaveTitle(/^24:5\d · Tập trung$/);
  await expect(page.locator('#go')).toHaveText('Dừng');
  await page.click('#go');
  await expect(page.locator('body')).toHaveClass(/\bpaused\b/);
  await expect(page.locator('#go')).toHaveText('Tiếp');
});

test('hết phiên tập trung thì ghi thống kê và chuyển sang nghỉ', async ({ page }) => {
  await page.fill('#tin', 'Học STM32');
  await page.press('#tin', 'Enter');
  await finishSessionSoon(page);
  await expect(page.locator('body')).toHaveAttribute('data-m', 'short');
  await expect(page.locator('#sP')).toHaveText('1');
  await expect(page.locator('#sM')).toHaveText('25');
  await expect(page.locator('#sS')).toHaveText('1');
  await expect(page.locator('#hist li')).toHaveCount(1);
  await expect(page.locator('#hist li')).toContainText('Tập trung · Học STM32');
  await expect(page.locator('#tasks li .est')).toHaveText('1/1');
  await expect(page.locator('#heat i.today')).toHaveAttribute('data-l', '1');
  await expect(page.locator('#dots i.on')).toHaveCount(1);
});

test('phím tắt đổi chế độ, bỏ qua và mở bảng phím tắt', async ({ page }) => {
  await blurActive(page);
  await page.keyboard.press('2');
  await expect(page.locator('body')).toHaveAttribute('data-m', 'short');
  await expect(page.locator('#time')).toHaveText('05:00');
  await page.keyboard.press('3');
  await expect(page.locator('body')).toHaveAttribute('data-m', 'long');
  await page.keyboard.press('1');
  await expect(page.locator('body')).toHaveAttribute('data-m', 'focus');
  await page.keyboard.press('Space');
  await expect(page.locator('body')).toHaveClass(/\brun\b/);
  await page.keyboard.press('s');
  await expect(page.locator('body')).toHaveAttribute('data-m', 'short');
  await expect(page.locator('#toast')).toContainText('Đã bỏ qua phiên');
  await page.keyboard.press('?');
  await expect(page.locator('#keys')).toBeVisible();
});

test('hoàn tác khi đổi chế độ lúc đang chạy', async ({ page }) => {
  await page.click('#go');
  await page.click('.tab[data-mode=long]');
  await expect(page.locator('body')).toHaveAttribute('data-m', 'long');
  await page.click('#toast button');
  await expect(page.locator('body')).toHaveAttribute('data-m', 'focus');
  await expect(page.locator('body')).toHaveClass(/\brun\b/);
});

test('trạng thái được giữ sau khi tải lại trang', async ({ page }) => {
  await page.fill('#tin', 'Đọc slide');
  await page.press('#tin', 'Enter');
  await page.fill('#nin', 'Mua mạch nạp');
  await page.press('#nin', 'Enter');
  await page.click('#go');
  await page.waitForTimeout(300);
  await page.reload();
  await expect(page.locator('#tasks li .t')).toHaveText(['Đọc slide']);
  await expect(page.locator('#notes li span')).toHaveText(['Mua mạch nạp']);
  await expect(page.locator('body')).toHaveClass(/\brun\b/);
  const state = await appState(page);
  expect(state.timer.st).toBe('running');
});
