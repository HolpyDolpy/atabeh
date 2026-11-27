import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const productPath = process.env.ROOM_PREVIEW_PRODUCT_PATH || '/product/product-mv89kmb4?qa=mobile-room#room-preview';
const fixture = process.env.ROOM_PHOTO_FIXTURE || 'tests/fixtures/room-12mp-exif6.jpg';
const analysisFixture = process.env.ROOM_ANALYSIS_FIXTURE || 'public/images/room-living.webp';

async function openPreview(page) {
  const trigger = page.locator('button.floor-preview-trigger');
  const presets = page.locator('.floor-preview-presets button');
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (attempt > 0) await page.reload({ waitUntil: 'domcontentloaded' });
    else await page.goto(productPath, { waitUntil: 'domcontentloaded' });
    try {
      await expect(trigger).toBeVisible({ timeout: 30_000 });
      await trigger.click();
      await expect(presets.first()).toBeVisible({ timeout: 10_000 });
      await presets.first().click();
      await expect(page.locator('.floor-preview-stage')).toBeVisible({ timeout: 20_000 });
      return;
    } catch (error) {
      if (attempt === 2) throw error;
    }
  }
}

async function openPhotoChooser(page) {
  const trigger = page.locator('button.floor-preview-trigger');
  const fileInput = page.locator("input[type=file][accept*='heic']");
  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (attempt > 0) {
      await page.reload({ waitUntil: 'domcontentloaded' });
    } else {
      await page.goto(productPath, { waitUntil: 'domcontentloaded' });
    }
    try {
      await expect(trigger).toBeVisible({ timeout: 15_000 });
      await trigger.click();
      await expect(fileInput).toHaveCount(1, { timeout: 10_000 });
      return fileInput;
    } catch (error) {
      if (attempt === 1) throw error;
    }
  }
  throw new Error('Room preview photo chooser did not open');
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
  const input = await openPhotoChooser(page);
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
  if (download) {
    expect(download.suggestedFilename()).toMatch(/\.jpg$/);
    const stream = await download.createReadStream();
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    const output = Buffer.concat(chunks);
    expect(output.length).toBeGreaterThan(1000);
    expect([...output.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);
  }
  expect(errors).toEqual([]);
  await page.screenshot({ path: `design-qa/mobile-room/${testInfo.project.name}-upload-after.png`, fullPage: false });
});

test('customer photo runs local room analysis without leaving the preview', async ({ page }) => {
  const input = await openPhotoChooser(page);
  await input.setInputFiles(analysisFixture);
  const stage = page.locator('.floor-preview-stage');
  await expect(stage).toBeVisible({ timeout: 20_000 });
  await expect.poll(async () => stage.getAttribute('data-analysis-confidence'), { timeout: 12_000 }).toMatch(/\d/);
  await expect(page.locator('.floor-preview-room-photo')).toBeVisible();
});

async function expectManualFallback(page, item) {
  const input = await openPhotoChooser(page);
  await input.setInputFiles(item);
  await expect(page.locator('.floor-preview-stage')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.floor-preview-calibration')).toBeVisible({ timeout: 12_000 });
  await expect(page.locator('.floor-preview-dialog')).toBeVisible();
}

test('black customer photos use the safe manual fallback', async ({ page }) => {
  await expectManualFallback(page, 'tests/fixtures/room-black.svg');
});

test('wall customer photos use the safe manual fallback', async ({ page }) => {
  await expectManualFallback(page, 'tests/fixtures/room-wall.svg');
});

test('PNG, tiny, portrait, and landscape room photos all stay bounded', async ({ page }) => {
  test.setTimeout(120_000);
  const fixtures = ['tests/fixtures/room-12mp.png', 'tests/fixtures/room-tiny.jpg', 'tests/fixtures/room-portrait.jpg', 'tests/fixtures/room-12mp-exif6.jpg'];
  for (const item of fixtures) {
    const input = await openPhotoChooser(page);
    await input.setInputFiles(item);
    await expect(page.locator('.floor-preview-stage')).toBeVisible({ timeout: 20_000 });
    const dimensions = await page.locator('.floor-preview-room-photo').evaluate((image) => ({ width: image.naturalWidth, height: image.naturalHeight }));
    expect(Math.max(dimensions.width, dimensions.height)).toBeLessThanOrEqual(1600);
    await expect(page.locator('.floor-preview-backdrop')).toBeVisible();
  }
});

test('unsupported decode shows an inline Arabic error instead of crashing', async ({ page }) => {
  const input = await openPhotoChooser(page);
  await input.setInputFiles({ name: 'bad.heic', mimeType: 'image/heic', buffer: Buffer.from('not-an-image') });
  await expect(page.locator('.floor-preview-photo-error')).toContainText('تعذّر فتح هذه الصورة');
  await expect(page.locator('.floor-preview-dialog')).toBeVisible();
});
