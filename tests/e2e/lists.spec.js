import { appState, expect, test } from './fixtures.js';

const addTasks = async (page, names) => {
  for (const name of names) {
    await page.fill('#tin', name);
    await page.press('#tin', 'Enter');
  }
};

test('thêm việc, chọn việc đang làm và tăng dự kiến', async ({ page }) => {
  await expect(page.locator('#tasks li.empty')).toHaveText('Chưa có việc nào');
  await addTasks(page, ['Một', 'Hai']);
  await expect(page.locator('#lbl')).toHaveText('Một');
  await page.locator('#tasks li', { hasText: 'Hai' }).locator('.t').click();
  await expect(page.locator('#lbl')).toHaveText('Hai');
  await page.locator('#tasks li', { hasText: 'Hai' }).locator('.est').click();
  await expect(page.locator('#tasks li', { hasText: 'Hai' }).locator('.est')).toHaveText('0/2');
  await page.locator('#tasks li', { hasText: 'Một' }).locator('input').check();
  await expect(page.locator('#tasks li', { hasText: 'Một' })).toHaveClass(/\bdone\b/);
});

test('kéo thả sắp xếp việc', async ({ page, isMobile }) => {
  test.skip(isMobile, 'kéo thả HTML5 chỉ dùng chuột');
  await addTasks(page, ['Một', 'Hai', 'Ba']);
  await page.locator('#tasks li', { hasText: 'Ba' }).dragTo(page.locator('#tasks li', { hasText: 'Một' }));
  await expect(page.locator('#tasks li .t')).toHaveText(['Ba', 'Một', 'Hai']);
});

test('xoá việc rồi hoàn tác', async ({ page }) => {
  await addTasks(page, ['Một', 'Hai']);
  await page.locator('#tasks li', { hasText: 'Một' }).locator('.del').click();
  await expect(page.locator('#tasks li .t')).toHaveText(['Hai']);
  await expect(page.locator('#toast')).toContainText('Đã xoá “Một”');
  await page.click('#toast button');
  await expect(page.locator('#tasks li .t')).toHaveText(['Một', 'Hai']);
});

test('ghi chú: thêm, xoá hết cần bấm hai lần, hoàn tác', async ({ page }) => {
  await page.fill('#nin', 'A');
  await page.press('#nin', 'Enter');
  await page.fill('#nin', 'B');
  await page.press('#nin', 'Enter');
  await expect(page.locator('#notes li span')).toHaveText(['B', 'A']);
  await page.click('#nClr');
  await expect(page.locator('#nClr')).toHaveText('Bấm lần nữa');
  await expect(page.locator('#notes li')).toHaveCount(2);
  await page.click('#nClr');
  await expect(page.locator('#notes li')).toHaveCount(0);
  await page.click('#toast button');
  await expect(page.locator('#notes li span')).toHaveText(['B', 'A']);
  const state = await appState(page);
  expect(state.notes).toEqual(['B', 'A']);
});
