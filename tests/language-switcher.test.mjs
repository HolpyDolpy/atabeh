import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { isEnglishPath, localizedPath } from '../lib/localeRouting.js';

test('locale paths keep the route and query string in both directions', () => {
  const cases = [
    ['/', '?q=طن', '/en?q=طن', '/?q=طن'],
    ['/shop', '?category=berlin&size=2%C3%972.9', '/en/shop?category=berlin&size=2%C3%972.9', '/shop?category=berlin&size=2%C3%972.9'],
    ['/product/marmara', '?size=2%C3%972.9', '/en/product/marmara?size=2%C3%972.9', '/product/marmara?size=2%C3%972.9'],
    ['/en/guides/rug-sizes', '?from=menu', '/en/guides/rug-sizes?from=menu', '/guides/rug-sizes?from=menu']
  ];
  for (const [pathname, search, english, arabic] of cases) {
    assert.equal(localizedPath(pathname, 'en', search), english);
    assert.equal(localizedPath(pathname, 'ar', search), arabic);
  }
});

test('English detection is path-based and never redirects by itself', () => {
  assert.equal(isEnglishPath('/en'), true);
  assert.equal(isEnglishPath('/en/shop'), true);
  assert.equal(isEnglishPath('/english'), false);
  assert.equal(isEnglishPath('/shop'), false);
});

test('switcher has plain language links and the locale initializer sets html direction early', () => {
  const switcher = fs.readFileSync('components/LanguageSwitcher.js', 'utf8');
  const documentComponent = fs.readFileSync('components/LocaleDocument.js', 'utf8');
  assert.match(switcher, /<Link[^>]*href=\{arabicHref\}/);
  assert.match(switcher, /<Link[^>]*href=\{englishHref\}/);
  assert.match(switcher, /atabeh_locale=/);
  assert.match(documentComponent, /root\.dir = english \? 'ltr' : 'rtl'/);
  assert.match(documentComponent, /atabeh-locale-init/);
});
