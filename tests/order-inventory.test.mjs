import test from 'node:test';
import assert from 'node:assert/strict';
import { aggregateVariantQuantities, inventoryTransition } from '../lib/orderInventory.js';

test('duplicate cart lines reserve their combined variant quantity',()=>{
  const totals=aggregateVariantQuantities([
    {variantId:'variant-a',quantity:2},
    {variantId:'variant-b',quantity:1},
    {variantId:'variant-a',quantity:3}
  ]);
  assert.deepEqual([...totals],[['variant-a',5],['variant-b',1]]);
});

test('invalid inventory rows cannot create negative or fractional reservations',()=>{
  const totals=aggregateVariantQuantities([
    {variantId:'',quantity:2},
    {variantId:'variant-a',quantity:0},
    {variantId:'variant-a',quantity:-1},
    {variantId:'variant-a',quantity:1.5},
    {variantId:'variant-a',quantity:2}
  ]);
  assert.deepEqual([...totals],[['variant-a',2]]);
});

test('order status changes restore or reserve inventory only at the cancellation boundary',()=>{
  assert.equal(inventoryTransition('PENDING','CANCELLED'),'RESTORE');
  assert.equal(inventoryTransition('DELIVERED','REFUNDED'),'RESTORE');
  assert.equal(inventoryTransition('CANCELLED','PROCESSING'),'RESERVE');
  assert.equal(inventoryTransition('REFUNDED','PENDING'),'RESERVE');
  assert.equal(inventoryTransition('CANCELLED','REFUNDED'),'NONE');
  assert.equal(inventoryTransition('PENDING','SHIPPED'),'NONE');
});
