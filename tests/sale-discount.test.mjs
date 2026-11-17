import test from 'node:test';
import assert from 'node:assert/strict';
import { discountPercent, formatSaleCountdown, getSaleSummary, isOnSale, productCurrentPrice, sortByHighestDiscount } from '../lib/sale.js';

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

test('card sale prices use the lowest available variant price', () => {
  const product={basePrice:180,compareAt:200,variants:[
    {price:170,stock:0,active:true},
    {price:150,stock:3,active:true},
    {price:140,stock:4,active:false}
  ]};
  assert.equal(productCurrentPrice(product),150);
  assert.deepEqual(getSaleSummary(product),{
    currentPrice:150,previousPrice:200,savings:50,percent:'25',percentValue:25,endsAt:null,countdown:null
  });
});

test('expired sales are hidden and live end dates receive an Arabic countdown', () => {
  const now=new Date('2026-11-17T10:00:00Z');
  assert.equal(formatSaleCountdown('2026-11-19T15:00:00Z',now),'ينتهي خلال 2 يوم 5 س');
  assert.equal(getSaleSummary({basePrice:75,compareAt:100},{endDate:'2026-11-17T09:59:00Z',now}),null);
});

test('sale ordering uses the real percentage before the cash saving', () => {
  const rows=sortByHighestDiscount([
    {id:'a',basePrice:80,compareAt:100},
    {id:'b',basePrice:60,compareAt:100},
    {id:'c',basePrice:70,compareAt:100}
  ]);
  assert.deepEqual(rows.map(row=>row.id),['b','c','a']);
});
