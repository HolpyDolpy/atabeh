import { test, expect } from '@playwright/test';

const productPath = '/product/preview-inv-001?qa=room-preview#room-preview';

async function openRoomPreview(page) {
  await page.goto(productPath, { waitUntil: 'domcontentloaded' });
  const trigger = page.getByRole('button', { name: /جرّب في غرفتك/ }).first();
  await expect(trigger).toBeVisible({ timeout: 20_000 });
  await trigger.evaluate((element) => element.click());
  await page.waitForTimeout(250);
  await expect(page.locator('.floor-preview-chooser')).toBeVisible({ timeout: 15_000 });
  await page.locator('.floor-preview-presets button').first().click();
  await expect(page.locator('.floor-preview-stage')).toBeVisible();
}

test.describe('Manasra-style room preview flow', () => {
  test('rotates, zooms, changes exact size, and supports custom sizing', async ({ page }) => {
    await openRoomPreview(page);
    const stage = page.locator('.floor-preview-stage');
    const rotate = page.locator('.floor-preview-rotation-ring');
    const rotateHandle = page.locator('.floor-preview-rotate-handle');
    const rug = page.locator('.floor-preview-rug:not(.floor-preview-rug-ghost)').first();

    await expect(rotate).toBeVisible();
    await expect(rotateHandle).toBeVisible();
    const rotateBox = await rotateHandle.boundingBox();
    if (!rotateBox) throw new Error('Rotation ring has no layout box');
    const beforeRotate = await rug.getAttribute('style');
    await page.mouse.move(rotateBox.x + rotateBox.width / 2, rotateBox.y + rotateBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(rotateBox.x + rotateBox.width / 2 + 36, rotateBox.y + rotateBox.height / 2 - 22);
    await expect(page.locator('.floor-preview-degree-label')).toBeVisible();
    await expect(page.locator('.floor-preview-rug-ghost')).toBeVisible();
    await page.mouse.up();
    await expect(page.locator('.floor-preview-rug-ghost')).toBeHidden();
    await expect.poll(() => rug.getAttribute('style')).not.toBe(beforeRotate);

    const scene = stage.locator('.floor-preview-scene');
    const beforeWheel = await scene.getAttribute('style');
    await stage.hover();
    await page.mouse.wheel(0, -180);
    await expect.poll(() => scene.getAttribute('style')).not.toBe(beforeWheel);

    const sizeChip = page.locator('.floor-preview-sizes button:not(.floor-preview-custom-size):not(.floor-preview-reset-size)').nth(1);
    await sizeChip.click();
    await expect(sizeChip).toHaveClass(/selected/);

    await page.locator('.floor-preview-custom-size').click();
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

  test('room switching, toolbar actions, and floor containment stay active', async ({ page }) => {
    await openRoomPreview(page);
    const stage = page.locator('.floor-preview-stage');
    const rug = page.locator('.floor-preview-rug:not(.floor-preview-rug-ghost)').first();
    const stageBox = await stage.boundingBox();
    const rugBox = await rug.boundingBox();
    if (!stageBox || !rugBox) throw new Error('Room preview geometry is not laid out');

    await expect(page.getByRole('button', { name: 'تغيير الغرفة' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'حفظ صورة المعاينة' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'مشاركة المعاينة' })).toBeVisible();
    await expect(page.locator('.floor-preview-zoom-controls')).toBeVisible();
    await expect(page.locator('.floor-preview-rotation-ring')).toBeVisible();
    await expect(page.locator('.floor-preview-foreground')).toBeVisible();

    const currentStageBox = await stage.boundingBox();
    const currentRugBox = await rug.boundingBox();
    if (!currentStageBox || !currentRugBox) throw new Error('Room preview geometry disappeared');
    expect(currentRugBox.width).toBeGreaterThan(0);
    expect(currentRugBox.height).toBeGreaterThan(0);
    const visibleWidth = Math.max(0, Math.min(currentRugBox.x + currentRugBox.width, currentStageBox.x + currentStageBox.width) - Math.max(currentRugBox.x, currentStageBox.x));
    const visibleHeight = Math.max(0, Math.min(currentRugBox.y + currentRugBox.height, currentStageBox.y + currentStageBox.height) - Math.max(currentRugBox.y, currentStageBox.y));
    expect(visibleWidth).toBeGreaterThanOrEqual(currentRugBox.width * 0.15);
    expect(visibleHeight).toBeGreaterThanOrEqual(currentRugBox.height * 0.15);

    await page.getByRole('button', { name: 'تغيير الغرفة' }).click();
    await expect(page.locator('.floor-preview-chooser')).toBeVisible();
  });

  test('moves over the floor toward furniture while keeping the occlusion layer and ghost', async ({ page }, testInfo) => {
    await openRoomPreview(page);
    const stage = page.locator('.floor-preview-stage');
    const rug = page.locator('.floor-preview-rug:not(.floor-preview-rug-ghost)').first();
    const stageBox = await stage.boundingBox();
    const rugBox = await rug.boundingBox();
    if (!stageBox || !rugBox) throw new Error('Room preview geometry is not laid out');
    const start = { x: rugBox.x + rugBox.width * 0.5, y: rugBox.y + rugBox.height * 0.62 };
    const target = { x: stageBox.x + stageBox.width * 0.52, y: stageBox.y + stageBox.height * 0.46 };
    const before = { x: rugBox.x, y: rugBox.y };
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(target.x, target.y, { steps: 5 });
    await expect(page.locator('.floor-preview-rug-ghost')).toBeVisible();
    await page.mouse.up();
    await expect(page.locator('.floor-preview-rug-ghost')).toBeHidden();
    await expect(page.locator('.floor-preview-foreground')).toBeVisible();
    const moved = await rug.boundingBox();
    if (!moved) throw new Error('Moved rug has no layout box');
    expect(Math.hypot(moved.x - before.x, moved.y - before.y)).toBeGreaterThan(8);
    await page.screenshot({ path: `design-qa/room-preview/${testInfo.project.name}-under-furniture.jpg` });
  });

  test('captures the requested mobile and desktop room-preview frames', async ({ page }, testInfo) => {
    await openRoomPreview(page);
    if (testInfo.project.name === 'mobile-390') await page.screenshot({ path: 'design-qa/room-preview/390.png' });
    if (testInfo.project.name === 'desktop-1440') await page.screenshot({ path: 'design-qa/room-preview/1440.png' });
  });
});
