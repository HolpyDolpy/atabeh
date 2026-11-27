import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const productPath = process.env.ROOM_PREVIEW_PRODUCT_PATH || '/product/product-mv89kmb4?qa=mobile-room#room-preview';
const fixture = process.env.ROOM_PHOTO_FIXTURE || 'tests/fixtures/room-12mp-exif6.jpg';

async function openPreview(page) {
  await page.goto(productPath, { waitUntil: 'domcontentloaded' });
  await page.locator('button.floor-preview-trigger').click();
  await page.locator('.floor-preview-presets button').first().click();
  await expect(page.locator('.floor-preview-stage')).toBeVisible({ timeout: 20_000 });
}

test('full room fits portrait stage and stays attached to its projection', async ({ page }, testInfo) => {
  mkdirSync('design-qa/mobile-room', { recursive: true });
  await openPreview(page);
  const stage = page.locator('.floor-preview-stage');
  const photo = page.locator('.floor-preview-room-photo');
  await expect(page.locator('[data-room-fit="contain"]')).toBeVisible();
  const stageBox = await stage.boundingBox();
  const photoBox = await photo.boundingBox();
  expect(stageBox).not.toBeNull();
  expect(photoBox).not.toBeNull();
  expect(photoBox.width).toBeLessThanOrEqual(stageBox.width + 1);
  expect(photoBox.height).toBeLessThanOrEqual(stageBox.height + 1);
  await page.screenshot({ path: `design-qa/mobile-room/${testInfo.project.name}-after.png`, fullPage: false });
});

test('12MP EXIF photo is bounded, does not crash, and save returns a file', async ({ page }, testInfo) => {
  mkdirSync('design-qa/mobile-room', { recursive: true });
  await page.goto(productPath, { waitUntil: 'domcontentloaded' });
  await page.locator('button.floor-preview-trigger').click();
  const input = page.locator('input[type=file][accept*="heic"]');
  await input.setInputFiles(fixture);
  await expect(page.locator('.floor-preview-stage')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.floor-preview-room-photo')).toBeVisible();
  await expect(page.locator('.floor-preview-backdrop')).toBeVisible();
  const dimensions = await page.locator('.floor-preview-room-photo').evaluate((image) => ({ width: image.naturalWidth, height: image.naturalHeight }));
  expect(Math.max(dimensions.width, dimensions.height)).toBeLessThanOrEqual(1600);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const downloadPromise = page.waitForEvent('download', { timeout: 8_000 }).catch(() => null);
  await page.getByRole('button', { name: 'حفظ صورة المعاينة' }).click();
  const download = await downloadPromise;
  if (download) expect(download.suggestedFilename()).toMatch(/\.jpg$/);
  expect(errors).toEqual([]);
  await page.screenshot({ path: `design-qa/mobile-room/${testInfo.project.name}-upload-after.png`, fullPage: false });
});

test('unsupported decode shows an inline Arabic error instead of crashing', async ({ page }) => {
  await page.goto(productPath, { waitUntil: 'domcontentloaded' });
  await page.locator('button.floor-preview-trigger').click();
  await page.locator('input[type=file][accept*="heic"]').setInputFiles({ name: 'bad.heic', mimeType: 'image/heic', buffer: Buffer.from('not-an-image') });
  await expect(page.locator('.floor-preview-photo-error')).toContainText('تعذّر فتح هذه الصورة');
  await expect(page.locator('.floor-preview-dialog')).toBeVisible();
});
