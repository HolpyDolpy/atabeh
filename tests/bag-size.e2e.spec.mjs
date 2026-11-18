import { test, expect } from '@playwright/test';

async function openFirstSizeWindow(page) {
  await page.goto('/shop', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.removeItem('atabeh_cart'));
  await page.reload({ waitUntil: 'domcontentloaded' });
  const triggers = page.locator('button.card-cta-v5,button.quick-shop-add');
  const count = await triggers.count();
  for (let index = 0; index < count; index += 1) {
    await triggers.nth(index).click();
    if (await page.locator('.bag-size-dialog').isVisible().catch(() => false)) return;
    const drawer = page.locator('.cart-drawer-layer.is-open');
    if (await drawer.isVisible().catch(() => false)) await page.locator('.cart-drawer-close').click();
  }
  throw new Error('No multi-size product opened the size window');
}

test('opens a size window, adds the selected size, and shows it in the cart', async ({ page }) => {
  await openFirstSizeWindow(page);
  const dialog = page.locator('.bag-size-dialog');
  const productName = await dialog.locator('h2').innerText();
  const available = dialog.locator('.bag-variant-chip:not([disabled])').first();
  await expect(available).toBeVisible();
  const size = await available.locator('.bag-variant-top b').innerText();
  const storedSize = size.replace(/×/g, '*').replace(/\s+(?:m|م)$/i, '');
  await available.click();
  await dialog.getByRole('button', { name: 'أضف إلى السلة' }).click();
  await expect(page.locator('.cart-drawer-layer.is-open')).toBeVisible();
  const cart = page.locator('.cart-drawer');
  await expect(cart).toContainText(productName);
  await expect(cart).toContainText(storedSize);
});

test('marks out-of-stock sizes as disabled when real inventory includes them', async ({ page }) => {
  await openFirstSizeWindow(page);
  const soldOut = page.locator('.bag-variant-chip[disabled]');
  if (!(await soldOut.count())) test.skip(true, 'This catalog sample has no out-of-stock variant');
  await expect(soldOut.first()).toContainText('نفد');
  await expect(soldOut.first()).toBeDisabled();
});
