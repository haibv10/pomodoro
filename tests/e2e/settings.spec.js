import { appState, blurActive, expect, test } from './fixtures.js';

test('chỉnh thời gian, chọn mẫu và đóng bằng Esc', async ({ page }) => {
  await page.click('#openSet');
  await expect(page.locator('body')).toHaveClass(/\bset\b/);
  const focus = page.locator('.stp[data-k=focus]');
  await focus.locator('button[data-d="1"]').click();
  await expect(focus.locator('output')).toHaveText('30′');
  await expect(page.locator('#time')).toHaveText('30:00');
  await expect(page.locator('#pres [data-pre="0"]')).toHaveAttribute('aria-pressed', 'false');
  await page.click('#pres [data-pre="1"]');
  await expect(page.locator('#time')).toHaveText('50:00');
  await expect(page.locator('#pres [data-pre="1"]')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(page.locator('body')).not.toHaveClass(/\bset\b/);
  expect((await appState(page)).settings).toMatchObject({ focus: 50, short: 10, long: 20, every: 3 });
});

test('công tắc và chuông được lưu', async ({ page }) => {
  await page.click('#openSet');
  await page.click('.sw[data-k=autoF]');
  await expect(page.locator('.sw[data-k=autoF]')).toHaveAttribute('aria-checked', 'true');
  await page.click('#bells [data-bell=soft]');
  await expect(page.locator('#bells [data-bell=soft]')).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(300);
  await page.reload();
  expect((await appState(page)).settings).toMatchObject({ autoF: true, sound: 'soft' });
});

test('phím M bật và tắt âm nền', async ({ page }) => {
  await blurActive(page);
  await page.keyboard.press('m');
  await expect(page.locator('#toast')).toContainText('Âm nền: Mưa');
  await page.keyboard.press('m');
  await expect(page.locator('#toast')).toContainText('Âm nền: tắt');
  expect((await appState(page)).settings.amb).toBe('none');
});

test('nhập dữ liệu sao lưu', async ({ page }) => {
  const backup = {
    cfg: { focus: 45 },
    tasks: [{ id: 7, n: 'Việc từ bản sao lưu', e: 3, d: 1, ok: false }],
    notes: ['ghi chú cũ'],
    log: {},
    hist: [],
  };
  await page.click('#openSet');
  await page.click('#bImp');
  await page.fill('#io', JSON.stringify(backup));
  await page.click('#bImp');
  await expect(page.locator('#ioS')).toHaveText('Đã nhập');
  await page.keyboard.press('Escape');
  await expect(page.locator('#time')).toHaveText('45:00');
  await expect(page.locator('#tasks li .t')).toHaveText(['Việc từ bản sao lưu']);
  await expect(page.locator('#notes li span')).toHaveText(['ghi chú cũ']);
});

test('dữ liệu nhập độc hại không chèn được HTML', async ({ page }) => {
  const evil = '"><img src=x onerror="window.__pwned=1">';
  const backup = {
    tasks: [{ id: 1, n: evil, e: 1, d: 0, ok: false }],
    notes: [evil],
    v: 2,
    music: { lists: [{ id: evil, name: evil, items: [] }] },
  };
  await page.click('#openSet');
  await page.click('#bImp');
  await page.fill('#io', JSON.stringify(backup));
  await page.click('#bImp');
  await page.keyboard.press('Escape');
  await page.click('#musB');
  await expect(page.locator('#lists .lc').first()).toContainText(evil);
  expect(await page.locator('img[src=x]').count()).toBe(0);
  expect(await page.evaluate(() => window.__pwned)).toBeUndefined();
});

test('mở trang với dữ liệu bản cũ được chuyển sang định dạng mới', async ({ page }) => {
  await page.evaluate(() => {
    const legacy = { cfg: { amb: 'yt', focus: 40 }, music: { breakList: 'l1', sync: false, lists: [] } };
    localStorage.clear();
    localStorage.setItem('pomo.v1', JSON.stringify(legacy));
  });
  await page.reload();
  await expect(page.locator('#time')).toHaveText('40:00');
  const state = await appState(page);
  expect(state.settings.amb).toBe('none');
  expect(state.music).toMatchObject({ sync: true, breakMode: 'list' });
  await page.waitForTimeout(300);
  await page.click('#go');
  await page.waitForTimeout(300);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('pomo.v2')));
  expect(saved.v).toBe(2);
  expect('syncV' in saved.music).toBe(false);
});
