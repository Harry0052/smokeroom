import { promises as fs } from 'node:fs';
import { expect, test } from '@playwright/test';

test('loads cleanly, self-contained, with a build stamp and provenance', async ({ page, baseURL }) => {
  const errors: string[] = [];
  const foreign: string[] = [];
  const origin = new URL(baseURL ?? '').origin;
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('requestfailed', (request) => errors.push(`request failed: ${request.url()}`));
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.protocol.startsWith('http') && url.origin !== origin) foreign.push(request.url());
  });

  await page.goto('./');
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('footer')).toContainText(/commit [0-9a-f]{7}/);
  await expect(page.locator('footer')).toContainText('License');

  const version = await (await page.request.get('./version.json')).json();
  expect(version.commit).toMatch(/^[0-9a-f]{40}$/);

  await expect(page.locator('body')).not.toContainText('TODO');
  expect(errors, 'console errors and failed requests').toEqual([]);
  expect(foreign, 'requests to other origins').toEqual([]);
});

test('core feature: held-out comparison on the real Tellus data', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('#stat-mae')).toBeVisible();
  await page.selectOption('#episode', '1'); // 25 Jul - 14 Aug 2024
  await page.selectOption('#room', 'C');
  await expect(page.locator('#stat-mae')).toContainText('0.80 µg/m³');
  await expect(page.locator('#stat-bias')).toContainText('-0.41 µg/m³');
  await expect(page.locator('#stat-usable')).toContainText('100.0%');
  await expect(page.locator('#stat-usable')).toContainText('252 of 252');
  await expect(page.locator('#conclusion')).toContainText('supported');
  await expect(page.locator('#baseline')).toContainText('5.86');
  await expect(page.locator('#rooms-table tbody tr')).toHaveCount(15);
  await expect(page.locator('canvas')).toHaveCount(2);

  const download = page.waitForEvent('download');
  await page.locator('#csv').click();
  const csv = (await fs.readFile(await (await download).path(), 'utf8')).trim().split('\n');
  expect(csv[0]).toContain('modelled_indoor_ug_m3');
  expect(csv).toHaveLength(505); // header + 504 hourly rows

  // Another episode gives a different, specific result; the controls drive the real engine output.
  await page.selectOption('#episode', '0');
  await page.selectOption('#room', 'C');
  await expect(page.locator('#stat-mae')).toContainText('2.10 µg/m³');
  await expect(page.locator('#stat-usable')).toContainText('312 of 312');
  await expect(page.locator('#conclusion')).toContainText('weak');
});

test('usable at phone width', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./');
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, 'horizontal overflow in px').toBeLessThanOrEqual(1);
});

test('still renders when the browser blocks storage', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Access is denied for this document.', 'SecurityError');
      },
    });
  });
  await page.goto('./');
  await expect(page.locator('h1')).toBeVisible();
  await page.getByRole('button', { name: /theme/i }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', /^(light|dark)$/);
});
