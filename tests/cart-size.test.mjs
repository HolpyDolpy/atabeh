import test from 'node:test';
import assert from 'node:assert/strict';
import { cartCount, cartItemKey, cartSavings, cartSubtotal, mergeCartItem } from '../lib/cart.js';

test('cart merge preserves a selected size and calculates totals', () => {
  const item = { variantId: 'v-160', quantity: 1, unitPrice: 240, compareAtTotal: 300, size: '1.6x2.3' };
  const next = mergeCartItem([], item);
  assert.equal(next[0].size, '1.6x2.3');
  assert.equal(cartCount(next), 1);
  assert.equal(cartSubtotal(next), 240);
  assert.equal(cartSavings(next), 60);
});

test('changing size replaces the old cart line instead of merging it', () => {
  const oldItem = { variantId: 'v-old', quantity: 1, unitPrice: 200 };
  const newItem = { variantId: 'v-new', quantity: 1, unitPrice: 260, size: '2x3' };
  const next = mergeCartItem([oldItem], newItem, cartItemKey(oldItem));
  assert.deepEqual(next.map(item => item.variantId), ['v-new']);
});
