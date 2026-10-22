import test from 'node:test';
import assert from 'node:assert/strict';
import { discountPercent, isOnSale } from '../lib/sale.js';

test('percentage discounts use the previous price as denominator', () => {
  assert.equal(discountPercent(150, 200), '25');
  assert.equal(discountPercent(70, 100), '30');
  assert.equal(discountPercent(0, 200), '100');
  assert.equal(discountPercent('149.99', '199.99'), '25');
});

test('selected-size totals yield the same genuine percent where proportional', () => {
  assert.equal(discountPercent(600, 800), '25');
  assert.equal(discountPercent(1200, 1600), '25');
});

test('sub-one-percent discounts are not misleadingly rounded to zero', () => {
  assert.equal(discountPercent(99.8, 100), '<1');
});

test('invalid or non-discounted values never receive a badge', () => {
  for (const [price, oldPrice] of [
    [100, 100], [101, 100], [-1, 100], [50, 0],
    ['not a price', 100], [Infinity, 100], [100, null]
  ]) {
    assert.equal(discountPercent(price, oldPrice), null, `${price} vs ${oldPrice}`);
  }
  assert.equal(isOnSale({basePrice:100,compareAt:150}),true);
  assert.equal(isOnSale({basePrice:100,compareAt:100}),false);
});
