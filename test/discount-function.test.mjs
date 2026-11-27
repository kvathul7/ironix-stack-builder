import test from 'node:test';
import assert from 'node:assert/strict';
import { cartLinesDiscountsGenerateRun as run } from '../shopify/extensions/stack-tier-discount/src/cart_lines_discounts_generate_run.js';

const line = (id, quantity, inLadder = true) => ({
  id, quantity,
  cost: { amountPerQuantity: { amount: '1249.0' }, compareAtAmountPerQuantity: { amount: '1311.0' } },
  merchandise: { __typename: 'ProductVariant', product: { inLadder } },
});
const input = (lines) => ({ cart: { lines }, discount: { discountClasses: ['PRODUCT'] } });

test('one vest: no extra discount (5% is already in the price)', () => {
  assert.deepEqual(run(input([line('a', 1)])).operations, []);
});

test('three vests: each line ends at 35% under compare-at', () => {
  const op = run(input([line('a', 2), line('b', 1)])).operations[0].productDiscountsAdd;
  assert.equal(op.candidates.length, 2);
  const pct = op.candidates[0].value.percentage.value;
  assert.ok(Math.abs(1249 * (1 - pct / 100) - 1311 * 0.65) < 0.1);
});

test('combo products (not tagged) do not count toward the ladder', () => {
  assert.deepEqual(run(input([line('a', 1), line('combo', 2, false)])).operations, []);
});
