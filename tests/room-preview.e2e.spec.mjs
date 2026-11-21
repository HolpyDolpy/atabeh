import { test, expect } from '@playwright/test';

const productPath = '/product/product-mv89q7rg?qa=room-preview#room-preview';

async function openRoomPreview(page) {
  await page.goto(productPath, { waitUntil: 'domcontentloaded' });
  const trigger = page.getByRole('button', { name: /جرّب السجادة/ }).first();
  await expect(trigger).toBeVisible({ timeout: 20_000 });
  await trigger.click();
  await expect(page.locator('.floor-preview-stage')).toBeVisible();
}

test.describe('room preview floor controls', () => {
  test('rotates, resizes with wheel, changes exact size, and supports custom sizing', async ({ page }) => {
    await openRoomPreview(page);
    const stage = page.locator('.floor-preview-stage');
    const rotate = page.locator('.floor-preview-rotate-handle');
    const resize = page.locator('.floor-preview-resize-handle');
    const dimensions = page.locator('.floor-preview-dimension-label');

    await expect(rotate).toBeVisible();
    await expect(resize).toBeVisible();
    const rotateBox = await rotate.boundingBox();
    if (!rotateBox) throw new Error('Rotate handle has no layout box');
    await page.mouse.move(rotateBox.x + rotateBox.width / 2, rotateBox.y + rotateBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(rotateBox.x + rotateBox.width / 2 + 36, rotateBox.y + rotateBox.height / 2 - 22);
    await expect(page.locator('.floor-preview-degree-label')).toBeVisible();
    await page.mouse.up();

    const beforeWheel = await dimensions.innerText();
    await stage.hover();
    await page.mouse.wheel(0, -180);
    await expect.poll(() => dimensions.innerText()).not.toBe(beforeWheel);

    const resizeBox = await resize.boundingBox();
    if (!resizeBox) throw new Error('Resize handle has no layout box');
    await page.mouse.move(resizeBox.x + resizeBox.width / 2, resizeBox.y + resizeBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(resizeBox.x + resizeBox.width / 2 + 42, resizeBox.y + resizeBox.height / 2 + 28);
    await page.mouse.up();

    const sizeChip = page.locator('.floor-preview-sizes button:not(.floor-preview-custom-size):not(.floor-preview-reset-size)').last();
    await sizeChip.click();
    await page.waitForTimeout(350);
    await expect(dimensions).toContainText('م');

    await dimensions.click();
    const popover = page.locator('.floor-preview-dimension-popover');
    await expect(popover).toBeVisible();
    const inputs = popover.locator('input');
    await inputs.nth(0).fill('3');
    await inputs.nth(1).fill('4');
    await popover.getByRole('button', { name: 'تطبيق' }).click();
    await expect(page.locator('.floor-preview-custom-size')).toBeVisible();
    await expect(page.locator('.floor-preview-order')).toHaveText('اطلب عبر واتساب');
    await expect(page.locator('.floor-preview-order')).toHaveAttribute('href', /wa\.me/);
  });

  test('pinch sizing, idle handles, touch wake-up, and floor containment stay active', async ({ page }, testInfo) => {
    await openRoomPreview(page);
    const stage = page.locator('.floor-preview-stage');
    const dimensions = page.locator('.floor-preview-dimension-label');
    const rug = page.locator('.floor-preview-rug');
    const stageBox = await stage.boundingBox();
    const rugBox = await rug.boundingBox();
    if (!stageBox || !rugBox) throw new Error('Room preview geometry is not laid out');

    const centerX = rugBox.x + rugBox.width / 2;
    const centerY = rugBox.y + rugBox.height / 2;
    const beforePinch = await dimensions.innerText();
    await page.evaluate(({ x, y }) => {
      const target = document.querySelector('.floor-preview-stage');
      const dispatch = (type, pointerId, clientX, clientY) => target.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId, pointerType: 'touch', clientX, clientY }));
      dispatch('pointerdown', 41, x - 24, y);
      dispatch('pointerdown', 42, x + 24, y);
      dispatch('pointermove', 42, x + 72, y);
      dispatch('pointerup', 41, x - 24, y);
      dispatch('pointerup', 42, x + 72, y);
    }, { x: centerX, y: centerY });
    await expect.poll(() => dimensions.innerText()).not.toBe(beforePinch);

    await page.waitForTimeout(2700);
    await expect(page.locator('.floor-preview-rotate-handle')).toBeHidden();
    await expect(page.locator('.floor-preview-resize-handle')).toBeHidden();

    if (testInfo.project.name.startsWith('mobile')) {
      await page.touchscreen.tap(centerX, centerY);
    } else {
      await page.mouse.move(centerX, centerY);
    }
    await expect(page.locator('.floor-preview-rotate-handle')).toBeVisible();
    await expect(page.locator('.floor-preview-resize-handle')).toBeVisible();

    const currentStageBox = await stage.boundingBox();
    const currentRugBox = await rug.boundingBox();
    if (!currentStageBox || !currentRugBox) throw new Error('Room preview geometry disappeared');
    expect(currentRugBox.width).toBeGreaterThan(0);
    expect(currentRugBox.height).toBeGreaterThan(0);
    expect(currentRugBox.width).toBeLessThanOrEqual(currentStageBox.width * 2);
    expect(currentRugBox.height).toBeLessThanOrEqual(currentStageBox.height * 2);
    await expect(dimensions).toContainText('م');
  });

  test('captures the requested mobile and desktop room-preview frames', async ({ page }, testInfo) => {
    await openRoomPreview(page);
    if (testInfo.project.name === 'mobile-390') await page.screenshot({ path: 'design-qa/room-preview/390.png' });
    if (testInfo.project.name === 'desktop-1440') await page.screenshot({ path: 'design-qa/room-preview/1440.png' });
  });
});
