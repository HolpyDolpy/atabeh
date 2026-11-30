import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = file => fs.readFileSync(file, 'utf8');

test('desktop navigation wires the cached showroom menu and real catalog candidates', () => {
  const header = read('components/Header.js');
  const catalog = read('lib/catalogCache.js');
  const sql = read('lib/publicCatalogSql.js');
  assert.match(header, /<MegaMenu categories=\{categories\} products=\{productCandidates\}/);
  assert.match(catalog, /productCandidates:products\.map\(toPublicProductCard\)/);
  assert.match(catalog, /readNavigationCatalog\(\)/);
  assert.match(sql, /FROM "Product" p JOIN "Category" c/);
  assert.match(sql, /LIMIT 36/);
  assert.match(catalog, /productCounts\.get\(category\.id\)\|\|0/);
});

test('navigation menu exposes keyboard, mobile history and safe responsive surfaces', () => {
  const mega = read('components/MegaMenu.js');
  const mobile = read('components/MobileHeader.js');
  const css = read('app/navigation-menu.css');
  assert.match(mega, /aria-expanded=\{open\}/);
  assert.match(mega, /ArrowDown/);
  assert.match(mega, /role="dialog"/);
  assert.match(mobile, /history\.pushState/);
  assert.match(mobile, /popstate/);
  assert.match(mobile, /event\.changedTouches\[0\]\.clientX/);
  assert.match(css, /height:100dvh/);
  assert.match(css, /grid-template-columns:repeat\(2/);
  assert.match(css, /prefers-reduced-motion/);
});
