import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('cart opens as a left-side drawer and keeps the full cart route available', () => {
  const header = read('components/Header.js');
  const drawer = read('components/CartDrawer.js');
  const styles = read('app/clean-storefront.css');

  assert.match(header, /<CartDrawer\/>/);
  assert.match(drawer, /href="\/cart"/);
  assert.match(styles, /\.cart-drawer\{position:fixed;inset:0 auto 0 0/);
});

test('admin login is not linked from the storefront chrome', () => {
  const header = read('components/Header.js');
  const footer = read('components/Footer.js');
  const adminPage = read('app/admin-access/page.js');

  assert.doesNotMatch(header, /admin-access/);
  assert.doesNotMatch(footer, /admin-access/);
  assert.match(adminPage, /AdminLoginForm/);
});
