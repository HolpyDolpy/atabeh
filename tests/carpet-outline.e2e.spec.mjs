import { test, expect } from '@playwright/test';

const productPath = '/product/preview-inv-001?qa=carpet-outline#room-preview';

async function openRoomPreview(page) {
  await page.goto(productPath, { waitUntil: 'domcontentloaded' });
  const trigger = page.getByRole('button', { name: /جرّب في غرفتك/ }).first();
  await expect(trigger).toBeVisible({ timeout: 20_000 });
  await trigger.click();
  await page.locator('.floor-preview-presets button').first().click();
  await expect(page.locator('.floor-preview-stage')).toBeVisible({ timeout: 15_000 });
}

test('captures the artificial-outline QA set', async ({ page }, testInfo) => {
  const prefix = `design-qa/carpet-outline/${testInfo.project.name}`;
  await openRoomPreview(page);
  const stage = page.locator('.floor-preview-stage');
  await stage.screenshot({ path: `${prefix}-large-carpet.png` });
  await stage.screenshot({ path: `${prefix}-carpet-inside-room.png` });

  await page.locator('.floor-preview-custom-size').click();
  const popover = page.locator('.floor-preview-dimension-popover');
  await popover.locator('input').nth(0).fill('0.8');
  await popover.locator('input').nth(1).fill('1.2');
  await popover.getByRole('button', { name: 'تطبيق' }).click();
  await stage.screenshot({ path: `${prefix}-small-carpet-empty-space.png` });
  await page.locator('.floor-preview-dialog').screenshot({ path: `${prefix}-room-preview.png` });
});
