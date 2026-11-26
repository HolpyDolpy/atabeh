import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

const productPath = process.env.ROOM_PREVIEW_PRODUCT_PATH || '/product/preview-inv-001?qa=room-preview&debug=room#room-preview';
const directions = [
  ['right', 200, 0],
  ['left', -200, 0],
  ['down', 0, 200],
  ['up', 0, -200]
];

async function openRoomPreview(page) {
  await page.goto(productPath, { waitUntil: 'domcontentloaded' });
  const trigger = page.locator('button.floor-preview-trigger').first();
  await expect(trigger).toBeVisible({ timeout: 20_000 });
  await trigger.evaluate((element) => element.click());
  await page.locator('.floor-preview-presets button').first().click();
  await expect(page.locator('.floor-preview-stage')).toBeVisible({ timeout: 15_000 });
}

async function centerOf(locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('Missing room-preview layout box');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function dragMouse(page, rug, stage, dx, dy) {
  const stageBox = await stage.boundingBox();
  const rugBox = await rug.boundingBox();
  if (!stageBox || !rugBox) throw new Error('Missing stage or rug layout box');
  const start = {
    x: stageBox.x + stageBox.width / 2,
    y: stageBox.y + stageBox.height * 0.68
  };
  const beforeCenter = await centerOf(rug);
  const grabLocal = await rug.evaluate((element, point) => {
    const stageBox = document.querySelector('.floor-preview-stage').getBoundingClientRect();
    const transform = getComputedStyle(element).transform;
    const matrix = new DOMMatrix(transform === 'none' ? undefined : transform);
    const local = matrix.inverse().transformPoint(new DOMPoint(point.x - stageBox.x, point.y - stageBox.y, 0));
    return { x: local.x, y: local.y };
  }, start);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + dx, start.y + dy, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(80);
  const afterGrab = await rug.evaluate((element, point) => {
    const stageBox = document.querySelector('.floor-preview-stage').getBoundingClientRect();
    const transform = getComputedStyle(element).transform;
    const matrix = new DOMMatrix(transform === 'none' ? undefined : transform);
    const screen = matrix.transformPoint(new DOMPoint(point.x, point.y, 0));
    return { x: screen.x + stageBox.x, y: screen.y + stageBox.y };
  }, grabLocal);
  return { start, end: { x: start.x + dx, y: start.y + dy }, before: rugBox, after: await rug.boundingBox(), beforeCenter, afterCenter: await centerOf(rug), afterGrab };
}

async function dragTouch(page, rug, stage, dx, dy) {
  const stageBox = await stage.boundingBox();
  const rugBox = await rug.boundingBox();
  if (!stageBox || !rugBox) throw new Error('Missing stage or rug layout box');
  const start = {
    x: stageBox.x + stageBox.width / 2,
    y: stageBox.y + stageBox.height * 0.68
  };
  const beforeCenter = await centerOf(rug);
  const grabLocal = await rug.evaluate((element, point) => {
    const stageBox = document.querySelector('.floor-preview-stage').getBoundingClientRect();
    const transform = getComputedStyle(element).transform;
    const matrix = new DOMMatrix(transform === 'none' ? undefined : transform);
    const local = matrix.inverse().transformPoint(new DOMPoint(point.x - stageBox.x, point.y - stageBox.y, 0));
    return { x: local.x, y: local.y };
  }, start);
  await page.evaluate(({ start, dx, dy }) => {
    const stage = document.querySelector('.floor-preview-stage');
    const emit = (type, x, y) => stage.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, pointerId: 41, pointerType: 'touch', isPrimary: true,
      buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y
    }));
    emit('pointerdown', start.x, start.y);
    for (let step = 1; step <= 12; step += 1) emit('pointermove', start.x + (dx * step) / 12, start.y + (dy * step) / 12);
    emit('pointerup', start.x + dx, start.y + dy);
  }, { start, dx, dy });
  await page.waitForTimeout(80);
  const afterGrab = await rug.evaluate((element, point) => {
    const stageBox = document.querySelector('.floor-preview-stage').getBoundingClientRect();
    const transform = getComputedStyle(element).transform;
    const matrix = new DOMMatrix(transform === 'none' ? undefined : transform);
    const screen = matrix.transformPoint(new DOMPoint(point.x, point.y, 0));
    return { x: screen.x + stageBox.x, y: screen.y + stageBox.y };
  }, grabLocal);
  return { start, end: { x: start.x + dx, y: start.y + dy }, before: rugBox, after: await rug.boundingBox(), beforeCenter, afterCenter: await centerOf(rug), afterGrab };
}

async function verifyDirections(page, mode, roomIndex, useTouch) {
  const stage = page.locator('.floor-preview-stage');
  const rug = page.locator('.floor-preview-rug:not(.floor-preview-rug-ghost)').first();
  const frames = [];
  await page.screenshot({ path: `design-qa/room-preview-drag/${mode}-${roomIndex}-before.png` });
  for (const [direction, dx, dy] of directions) {
    await page.getByRole('button', { name: 'إعادة ضبط السجادة' }).click();
    const rotationBefore = await stage.getAttribute('data-rug-rotation');
    const result = useTouch ? await dragTouch(page, rug, stage, dx, dy) : await dragMouse(page, rug, stage, dx, dy);
    if (!result.after) throw new Error(`No rug box after ${direction} drag`);
    const movedX = result.afterGrab.x - result.start.x;
    const movedY = result.afterGrab.y - result.start.y;
    const expected = Math.abs(dx || dy);
    const actual = Math.abs(dx ? movedX : movedY);
    const withinPointerTolerance = actual >= expected - 10 && actual <= expected + 10;
    if (!withinPointerTolerance) {
      // At the camera edge the 15%-visible rule is the intentional second
      // limit. It may shorten a 200px move, but it must remain directional.
      expect(actual, `${mode} ${direction} guarded movement`).toBeGreaterThan(80);
      expect(Math.sign(dx ? movedX : movedY), `${mode} ${direction} direction`).toBe(Math.sign(dx || dy));
    }
    expect(await stage.getAttribute('data-rug-rotation')).toBe(rotationBefore);
    expect(await stage.getAttribute('data-gesture-mode')).toBe('idle');
    frames.push({ direction, before: result.before, after: result.after, beforeCenter: result.beforeCenter, afterCenter: result.afterCenter, movedX, movedY, rotationBefore });
    await page.screenshot({ path: `design-qa/room-preview-drag/${mode}-${roomIndex}-${direction}.png` });
  }
  return frames;
}

async function switchRoom(page, roomIndex) {
  if (roomIndex === 0) return;
  await page.getByRole('button', { name: 'تغيير الغرفة' }).click();
  await page.locator('.floor-preview-presets button').nth(roomIndex).click();
  await expect(page.locator('.floor-preview-stage')).toBeVisible();
}

for (const config of [
  { name: 'mouse-390', width: 390, height: 844, isMobile: false, hasTouch: false, touch: false },
  { name: 'touch-390', width: 390, height: 844, isMobile: true, hasTouch: true, touch: true },
  { name: 'mouse-1440', width: 1440, height: 900, isMobile: false, hasTouch: false, touch: false },
  { name: 'touch-1440', width: 1440, height: 900, isMobile: true, hasTouch: true, touch: true }
]) {
  test(`${config.name}: body drag moves, never rotates, and returns to idle`, async ({ browser }) => {
    test.setTimeout(90_000);
    const context = await browser.newContext({
      viewport: { width: config.width, height: config.height },
      isMobile: config.isMobile,
      hasTouch: config.hasTouch,
      locale: 'ar'
    });
    const page = await context.newPage();
    const debug = [];
    page.on('console', (message) => {
      if (message.text().includes('[room-preview-debug]')) debug.push(message.text());
    });
    mkdirSync('design-qa/room-preview-drag', { recursive: true });
    await openRoomPreview(page);
    const frames = [];
    for (let roomIndex = 0; roomIndex < 3; roomIndex += 1) {
      await switchRoom(page, roomIndex);
      frames.push({ roomIndex, directions: await verifyDirections(page, config.name, roomIndex, config.touch) });
    }
    writeFileSync(`design-qa/room-preview-drag/${config.name}.json`, JSON.stringify({ config, frames, debug }, null, 2));
    await context.close();
  });
}

test('handle rotation and pinch are followed by a working body drag', async ({ page }) => {
  await openRoomPreview(page);
  const stage = page.locator('.floor-preview-stage');
  const rug = page.locator('.floor-preview-rug:not(.floor-preview-rug-ghost)').first();
  const rotateHandle = page.locator('.floor-preview-rotate-handle');
  const handleBox = await rotateHandle.boundingBox();
  if (!handleBox) throw new Error('Missing rotate handle');
  await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(handleBox.x + 35, handleBox.y - 22, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => stage.getAttribute('data-gesture-mode')).toBe('idle');

  const before = await centerOf(rug);
  await page.evaluate(({ before }) => {
    const stage = document.querySelector('.floor-preview-stage');
    const emit = (type, id, x, y) => stage.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y }));
    emit('pointerdown', 51, before.x - 35, before.y);
    emit('pointerdown', 52, before.x + 35, before.y);
    emit('pointermove', 51, before.x - 60, before.y);
    emit('pointermove', 52, before.x + 60, before.y);
    emit('pointerup', 51, before.x - 60, before.y);
    emit('pointerup', 52, before.x + 60, before.y);
  }, { before });
  await expect.poll(() => stage.getAttribute('data-gesture-mode')).toBe('idle');
  const moved = await dragMouse(page, rug, stage, 200, 0);
  expect(Math.abs((moved.after?.x || 0) - moved.before.x)).toBeGreaterThan(175);
  await expect(page.locator('.floor-preview-backdrop')).toBeVisible();
});
