import { test, expect } from '@playwright/test';

test('desktop showroom menu opens, changes category and closes with Escape', async ({ page }, testInfo) => {
  if (testInfo.project.name.startsWith('mobile')) return;
  await page.goto('/?nav-qa=desktop', { waitUntil: 'domcontentloaded' });
  const trigger = page.getByRole('button', { name: 'فتح قائمة الأقسام' });
  await expect(trigger).toBeVisible();
  await trigger.hover();
  await expect(page.getByTestId('showroom-mega-panel')).toBeVisible();
  await expect(page.getByRole('listbox', { name: 'أنواع السجاد' })).toBeVisible();
  const options = page.getByRole('option');
  if (await options.count() > 1) {
    await options.nth(1).click();
    await expect(options.nth(1)).toHaveAttribute('aria-selected', 'true');
  }
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('showroom-mega-panel')).toBeHidden();
});

test('mobile menu is full screen and category view returns with history', async ({ page }, testInfo) => {
  if (!testInfo.project.name.startsWith('mobile')) return;
  await page.goto('/?nav-qa=mobile', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'فتح القائمة' }).click();
  const menu = page.locator('.mobile-menu-panel.is-open');
  await expect(menu).toBeVisible();
  const box = await menu.boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(380);
  const categories = menu.locator('.mobile-menu-category-grid button');
  if (await categories.count()) {
    await categories.first().click();
    await expect(menu.locator('.mobile-menu-category-view')).toBeVisible();
    await page.goBack();
    await expect(menu.locator('.mobile-menu-category-grid')).toBeVisible();
  }
});
